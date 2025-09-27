const express = require('express');
const http = require('http');
const socketIo = require('socket.io');
const mongoose = require('mongoose');
const session = require('express-session');
const MongoStore = require('connect-mongo');
const rateLimit = require('express-rate-limit');
const helmet = require('helmet');
const path = require('path');
require('dotenv').config();

const app = express();
const server = http.createServer(app);
const io = socketIo(server);

// Import models
const User = require('./models/User');
const ChatRoom = require('./models/ChatRoom');
const Message = require('./models/Message');

// Import utilities
const { generatePseudonym } = require('./utils/pseudonymGenerator');
const { matchUsers } = require('./utils/matching');
const { cleanupExpiredData } = require('./utils/cleanup');

// MongoDB connection
mongoose.connect(process.env.MONGODB_URI || 'mongodb://localhost:27017/student-chat', {
  useNewUrlParser: true,
  useUnifiedTopology: true,
});

// Middleware
app.use(helmet({
  contentSecurityPolicy: false, // Disable for Socket.IO
}));

app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(express.static(path.join(__dirname, 'public')));

// Rate limiting
const limiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 100 // limit each IP to 100 requests per windowMs
});
app.use(limiter);

// Session middleware
const sessionMiddleware = session({
  secret: process.env.SESSION_SECRET || 'your-secret-key',
  resave: false,
  saveUninitialized: true,
  store: MongoStore.create({
    mongoUrl: process.env.MONGODB_URI || 'mongodb://localhost:27017/student-chat'
  }),
  cookie: { 
    secure: false, // Set to true if using HTTPS
    maxAge: 24 * 60 * 60 * 1000 // 24 hours
  }
});

app.use(sessionMiddleware);

// View engine setup
app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'views'));

// Routes
app.get('/', (req, res) => {
  res.render('index');
});

app.get('/chat', async (req, res) => {
  if (!req.session.user) {
    // Generate pseudonym for new user
    const pseudonym = generatePseudonym();
    const avatarColor = `#${Math.floor(Math.random()*16777215).toString(16)}`;
    
    const user = new User({
      sessionId: req.session.id,
      pseudonym: pseudonym,
      avatarColor: avatarColor,
      lastActive: new Date()
    });
    
    await user.save();
    req.session.user = user;
  }
  
  res.render('chat', { user: req.session.user });
});

app.post('/set-preferences', async (req, res) => {
  try {
    const { topics, chatType } = req.body;
    
    if (!req.session.user) {
      return res.status(401).json({ error: 'Not authenticated' });
    }
    
    await User.findByIdAndUpdate(req.session.user._id, {
      preferredTopics: topics,
      chatPreferences: chatType,
      lastActive: new Date()
    });
    
    req.session.user.preferredTopics = topics;
    req.session.user.chatPreferences = chatType;
    
    res.json({ success: true });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Socket.IO connection handling
io.use((socket, next) => {
  sessionMiddleware(socket.request, {}, next);
});

io.on('connection', (socket) => {
  console.log('User connected:', socket.id);
  
  socket.on('join-matching-queue', async (data) => {
    try {
      const { chatType, topic } = data;
      const user = socket.request.session.user;
      
      if (!user) {
        socket.emit('error', 'User not authenticated');
        return;
      }
      
      // Add user to matching queue
      socket.userId = user._id;
      socket.join('matching-queue');
      
      // Try to find a match
      if (chatType === '1v1') {
        const match = await matchUsers(user._id, topic, '1v1');
        if (match) {
          // Create private room
          const room = new ChatRoom({
            roomType: '1v1',
            topicCategory: topic,
            participants: [user._id, match._id],
            participantCount: 2
          });
          await room.save();
          
          // Join both users to room
          socket.join(room._id.toString());
          const matchSocket = [...io.sockets.sockets.values()]
            .find(s => s.userId && s.userId.toString() === match._id.toString());
          
          if (matchSocket) {
            matchSocket.join(room._id.toString());
            io.to(room._id.toString()).emit('match-found', {
              roomId: room._id,
              roomType: '1v1',
              topic: topic
            });
          }
        } else {
          socket.emit('waiting-for-match', { chatType, topic });
        }
      } else {
        // Group chat
        let groupRoom = await ChatRoom.findOne({
          roomType: 'group',
          topicCategory: topic,
          participantCount: { $lt: 10 }, // Max 10 people per group
          createdAt: { $gte: new Date(Date.now() - 60 * 60 * 1000) } // Active within last hour
        });
        
        if (!groupRoom) {
          groupRoom = new ChatRoom({
            roomType: 'group',
            topicCategory: topic,
            participants: [user._id],
            participantCount: 1
          });
          await groupRoom.save();
        } else {
          await ChatRoom.findByIdAndUpdate(groupRoom._id, {
            $addToSet: { participants: user._id },
            $inc: { participantCount: 1 }
          });
        }
        
        socket.join(groupRoom._id.toString());
        socket.emit('match-found', {
          roomId: groupRoom._id,
          roomType: 'group',
          topic: topic
        });
        
        socket.to(groupRoom._id.toString()).emit('user-joined', {
          pseudonym: user.pseudonym,
          avatarColor: user.avatarColor
        });
      }
    } catch (error) {
      console.error('Error in matching:', error);
      socket.emit('error', 'Failed to join matching queue');
    }
  });
  
  socket.on('send-message', async (data) => {
    try {
      const { roomId, message } = data;
      const user = socket.request.session.user;
      
      if (!user || !message.trim()) {
        return;
      }
      
      // Save message to database
      const newMessage = new Message({
        roomId: roomId,
        senderPseudonym: user.pseudonym,
        senderColor: user.avatarColor,
        messageText: message.trim(),
        timestamp: new Date()
      });
      
      await newMessage.save();
      
      // Broadcast message to room
      io.to(roomId).emit('new-message', {
        pseudonym: user.pseudonym,
        avatarColor: user.avatarColor,
        message: message.trim(),
        timestamp: new Date().toISOString()
      });
      
    } catch (error) {
      console.error('Error sending message:', error);
      socket.emit('error', 'Failed to send message');
    }
  });
  
  socket.on('typing', (data) => {
    const user = socket.request.session.user;
    if (user && data.roomId) {
      socket.to(data.roomId).emit('user-typing', {
        pseudonym: user.pseudonym,
        isTyping: data.isTyping
      });
    }
  });
  
  socket.on('leave-room', async (data) => {
    try {
      const { roomId } = data;
      const user = socket.request.session.user;
      
      if (user && roomId) {
        socket.leave(roomId);
        
        // Update room participant count
        const room = await ChatRoom.findById(roomId);
        if (room) {
          await ChatRoom.findByIdAndUpdate(roomId, {
            $pull: { participants: user._id },
            $inc: { participantCount: -1 }
          });
          
          socket.to(roomId).emit('user-left', {
            pseudonym: user.pseudonym
          });
        }
      }
    } catch (error) {
      console.error('Error leaving room:', error);
    }
  });
  
  socket.on('disconnect', async () => {
    console.log('User disconnected:', socket.id);
    
    const user = socket.request.session.user;
    if (user) {
      // Update last active time
      await User.findByIdAndUpdate(user._id, {
        lastActive: new Date()
      });
    }
  });
});

// Cleanup expired data every hour
setInterval(cleanupExpiredData, 60 * 60 * 1000);

const PORT = process.env.PORT || 3000;
server.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});
const User = require('../models/User');
const ChatRoom = require('../models/ChatRoom');

// Store waiting users in memory for quick matching
const waitingQueue = new Map();

async function matchUsers(userId, topic, chatType) {
  try {
    const currentUser = await User.findById(userId);
    if (!currentUser) return null;
    
    if (chatType === '1v1') {
      // Look for waiting users with the same topic preference
      const queueKey = `${topic}_1v1`;
      
      if (waitingQueue.has(queueKey)) {
        const waitingUsers = waitingQueue.get(queueKey);
        
        // Find a match (first available user)
        for (let i = 0; i < waitingUsers.length; i++) {
          const waitingUserId = waitingUsers[i];
          
          // Make sure the waiting user still exists and is different
          if (waitingUserId !== userId.toString()) {
            const waitingUser = await User.findById(waitingUserId);
            
            if (waitingUser && isUserActive(waitingUser)) {
              // Remove matched user from queue
              waitingUsers.splice(i, 1);
              if (waitingUsers.length === 0) {
                waitingQueue.delete(queueKey);
              }
              
              return waitingUser;
            } else {
              // Remove inactive user from queue
              waitingUsers.splice(i, 1);
              i--;
            }
          }
        }
      }
      
      // No match found, add current user to queue
      if (!waitingQueue.has(queueKey)) {
        waitingQueue.set(queueKey, []);
      }
      waitingQueue.get(queueKey).push(userId.toString());
      
      return null;
    }
    
    return null; // Group matching is handled differently in server.js
    
  } catch (error) {
    console.error('Error in matchUsers:', error);
    return null;
  }
}

function isUserActive(user) {
  const fiveMinutesAgo = new Date(Date.now() - 5 * 60 * 1000);
  return user.lastActive > fiveMinutesAgo;
}

// Clean up inactive users from waiting queues
function cleanupWaitingQueues() {
  for (const [key, users] of waitingQueue.entries()) {
    Promise.all(users.map(userId => User.findById(userId)))
      .then(userDocs => {
        const activeUsers = userDocs
          .filter(user => user && isUserActive(user))
          .map(user => user._id.toString());
        
        if (activeUsers.length === 0) {
          waitingQueue.delete(key);
        } else {
          waitingQueue.set(key, activeUsers);
        }
      })
      .catch(err => console.error('Error cleaning up waiting queues:', err));
  }
}

// Clean up every 2 minutes
setInterval(cleanupWaitingQueues, 2 * 60 * 1000);

async function getActiveRooms(userId) {
  try {
    const user = await User.findById(userId);
    if (!user) return [];
    
    const rooms = await ChatRoom.find({
      participants: userId,
      isActive: true,
      createdAt: { $gte: new Date(Date.now() - 24 * 60 * 60 * 1000) } // Last 24 hours
    }).sort({ lastActivity: -1 });
    
    return rooms;
  } catch (error) {
    console.error('Error getting active rooms:', error);
    return [];
  }
}

module.exports = {
  matchUsers,
  getActiveRooms,
  cleanupWaitingQueues
};
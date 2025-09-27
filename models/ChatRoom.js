const mongoose = require('mongoose');

const chatRoomSchema = new mongoose.Schema({
  roomType: {
    type: String,
    enum: ['1v1', 'group'],
    required: true
  },
  topicCategory: {
    type: String,
    enum: ['academic-stress', 'relationships', 'anxiety', 'depression', 'career', 'family', 'social', 'general'],
    required: true
  },
  participants: [{
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User'
  }],
  participantCount: {
    type: Number,
    default: 0
  },
  createdAt: {
    type: Date,
    default: Date.now,
    expires: 604800 // 7 days in seconds
  },
  lastActivity: {
    type: Date,
    default: Date.now
  },
  isActive: {
    type: Boolean,
    default: true
  }
});

// Index for TTL (7 days)
chatRoomSchema.index({ createdAt: 1 }, { expireAfterSeconds: 604800 });

// Index for finding available group rooms
chatRoomSchema.index({ 
  roomType: 1, 
  topicCategory: 1, 
  participantCount: 1, 
  isActive: 1,
  createdAt: 1 
});

module.exports = mongoose.model('ChatRoom', chatRoomSchema);
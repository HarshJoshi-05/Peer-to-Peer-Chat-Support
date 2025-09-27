const mongoose = require('mongoose');

const messageSchema = new mongoose.Schema({
  roomId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'ChatRoom',
    required: true
  },
  senderPseudonym: {
    type: String,
    required: true
  },
  senderColor: {
    type: String,
    required: true
  },
  messageText: {
    type: String,
    required: true,
    maxlength: 1000 // Limit message length
  },
  timestamp: {
    type: Date,
    default: Date.now,
    expires: 604800 // 7 days in seconds
  },
  messageType: {
    type: String,
    enum: ['text', 'system'],
    default: 'text'
  },
  isReported: {
    type: Boolean,
    default: false
  }
});

// TTL index for 7-day retention
messageSchema.index({ timestamp: 1 }, { expireAfterSeconds: 604800 });

// Index for querying messages by room
messageSchema.index({ roomId: 1, timestamp: 1 });

module.exports = mongoose.model('Message', messageSchema);
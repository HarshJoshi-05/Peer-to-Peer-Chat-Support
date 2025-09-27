const mongoose = require('mongoose');

const userSchema = new mongoose.Schema({
  sessionId: {
    type: String,
    required: true,
    unique: true
  },
  pseudonym: {
    type: String,
    required: true,
    unique: true
  },
  avatarColor: {
    type: String,
    required: true
  },
  preferredTopics: [{
    type: String,
    enum: ['academic-stress', 'relationships', 'anxiety', 'depression', 'career', 'family', 'social', 'general']
  }],
  chatPreferences: {
    type: String,
    enum: ['1v1', 'group', 'both'],
    default: 'both'
  },
  createdAt: {
    type: Date,
    default: Date.now,
    expires: 86400 // 24 hours in seconds
  },
  lastActive: {
    type: Date,
    default: Date.now
  }
});

// Index for cleanup
userSchema.index({ createdAt: 1 }, { expireAfterSeconds: 86400 });

module.exports = mongoose.model('User', userSchema);
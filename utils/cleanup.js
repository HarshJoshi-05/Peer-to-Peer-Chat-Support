const User = require('../models/User');
const ChatRoom = require('../models/ChatRoom');
const Message = require('../models/Message');

async function cleanupExpiredData() {
  try {
    console.log('Starting cleanup process...');
    
    // Clean up expired messages (older than 7 days)
    const sevenDaysAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
    
    const expiredMessages = await Message.deleteMany({
      timestamp: { $lt: sevenDaysAgo }
    });
    
    console.log(`Cleaned up ${expiredMessages.deletedCount} expired messages`);
    
    // Clean up expired chat rooms (older than 7 days)
    const expiredRooms = await ChatRoom.deleteMany({
      createdAt: { $lt: sevenDaysAgo }
    });
    
    console.log(`Cleaned up ${expiredRooms.deletedCount} expired chat rooms`);
    
    // Clean up inactive users (last active more than 24 hours ago)
    const twentyFourHoursAgo = new Date(Date.now() - 24 * 60 * 60 * 1000);
    
    const inactiveUsers = await User.deleteMany({
      lastActive: { $lt: twentyFourHoursAgo }
    });
    
    console.log(`Cleaned up ${inactiveUsers.deletedCount} inactive users`);
    
    // Clean up empty or inactive rooms
    const emptyRooms = await ChatRoom.deleteMany({
      $or: [
        { participantCount: 0 },
        { participants: { $size: 0 } }
      ]
    });
    
    console.log(`Cleaned up ${emptyRooms.deletedCount} empty rooms`);
    
    // Update room participant counts based on active users
    const rooms = await ChatRoom.find({ isActive: true });
    
    for (const room of rooms) {
      const activeParticipants = await User.find({
        _id: { $in: room.participants },
        lastActive: { $gte: twentyFourHoursAgo }
      });
      
      if (activeParticipants.length !== room.participantCount) {
        await ChatRoom.findByIdAndUpdate(room._id, {
          participants: activeParticipants.map(u => u._id),
          participantCount: activeParticipants.length
        });
      }
      
      // Mark room as inactive if no participants
      if (activeParticipants.length === 0) {
        await ChatRoom.findByIdAndUpdate(room._id, {
          isActive: false
        });
      }
    }
    
    console.log('Cleanup process completed successfully');
    
  } catch (error) {
    console.error('Error during cleanup process:', error);
  }
}

async function getSystemStats() {
  try {
    const stats = {
      activeUsers: await User.countDocuments({
        lastActive: { $gte: new Date(Date.now() - 60 * 60 * 1000) } // Last hour
      }),
      totalRooms: await ChatRoom.countDocuments({ isActive: true }),
      oneOnOneRooms: await ChatRoom.countDocuments({ 
        roomType: '1v1', 
        isActive: true 
      }),
      groupRooms: await ChatRoom.countDocuments({ 
        roomType: 'group', 
        isActive: true 
      }),
      messagesLast24h: await Message.countDocuments({
        timestamp: { $gte: new Date(Date.now() - 24 * 60 * 60 * 1000) }
      }),
      totalMessages: await Message.countDocuments()
    };
    
    return stats;
  } catch (error) {
    console.error('Error getting system stats:', error);
    return null;
  }
}

// Emergency cleanup function for immediate use
async function emergencyCleanup() {
  try {
    console.log('Starting emergency cleanup...');
    
    // Force clean all data older than retention period
    const sevenDaysAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
    const oneDayAgo = new Date(Date.now() - 24 * 60 * 60 * 1000);
    
    // Clean messages
    await Message.deleteMany({ timestamp: { $lt: sevenDaysAgo } });
    
    // Clean rooms
    await ChatRoom.deleteMany({ createdAt: { $lt: sevenDaysAgo } });
    
    // Clean users
    await User.deleteMany({ lastActive: { $lt: oneDayAgo } });
    
    console.log('Emergency cleanup completed');
    
  } catch (error) {
    console.error('Error during emergency cleanup:', error);
  }
}

module.exports = {
  cleanupExpiredData,
  getSystemStats,
  emergencyCleanup
};
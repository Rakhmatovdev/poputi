'use strict';

const logger = require('../utils/logger');
const redisClient = require('../config/redis');
const User = require('../models/User');
const registerRideHandlers = require('./ride.socket');
const registerPresenceHandlers = require('./presence.socket');
const registerChatHandlers = require('./chat.socket');
const registerLocationHandlers = require('./location.socket');
const registerNotificationHandlers = require('./notification.socket');

/**
 * Main socket handler registration
 * Called on each new socket connection
 */
function registerSocketHandlers(socket, io) {
  const userId = socket.user?.userId;
  const userRole = socket.user?.role;

  if (!userId) {
    logger.warn('Socket connected without user ID, disconnecting...');
    socket.disconnect(true);
    return;
  }

  // Join user's personal room (for targeted messages)
  socket.join(userId);
  logger.info(`User ${userId} joined personal room`);

  // Register all event handler modules
  registerPresenceHandlers(socket, io);
  registerRideHandlers(socket, io);
  registerChatHandlers(socket, io);
  registerLocationHandlers(socket, io);
  registerNotificationHandlers(socket, io);

  // Handle disconnection
  socket.on('disconnect', async (reason) => {
    logger.info(`Socket disconnected: ${socket.id} - User: ${userId} - Reason: ${reason}`);

    try {
      // Update user's last seen and online status
      await User.findByIdAndUpdate(userId, {
        isOnline: false,
        lastSeen: new Date(),
      });

      // Remove from Redis online tracking
      await redisClient.del(`online:${userId}`);
      await redisClient.srem('drivers:online', userId);

      // Broadcast offline status
      socket.broadcast.emit('user:offline', { userId });
    } catch (error) {
      logger.error('Error handling disconnect:', error.message);
    }
  });

  // Handle errors
  socket.on('error', (err) => {
    logger.error(`Socket error for user ${userId}:`, err.message);
  });
}

module.exports = registerSocketHandlers;

'use strict';

const redisClient = require('../config/redis');
const User = require('../models/User');
const DriverProfile = require('../models/DriverProfile');
const logger = require('../utils/logger');

const ONLINE_TTL = 35; // 35 seconds (slightly more than ping interval)
const PING_INTERVAL = 25000; // 25 seconds

/**
 * Register presence-related socket event handlers
 * @param {Object} socket - Socket.io socket instance
 * @param {Object} io - Socket.io server instance
 */
function registerPresenceHandlers(socket, io) {
  const userId = socket.user?.userId;
  const userRole = socket.user?.role;

  // Mark user online on connection
  (async () => {
    try {
      await redisClient.setex(`online:${userId}`, ONLINE_TTL, '1');
      await User.findByIdAndUpdate(userId, { isOnline: true });

      // Broadcast online status
      socket.broadcast.emit('user:online', { userId });
      logger.debug(`User ${userId} marked online`);
    } catch (error) {
      logger.error('Error marking user online:', error.message);
    }
  })();

  /**
   * ping - Client sends periodic ping to keep presence alive
   */
  socket.on('ping', async () => {
    try {
      await redisClient.setex(`online:${userId}`, ONLINE_TTL, '1');
      socket.emit('pong', { timestamp: Date.now() });
    } catch (error) {
      logger.error('ping handler error:', error.message);
    }
  });

  /**
   * driver:online - Approved driver goes online and joins driver pool
   */
  socket.on('driver:online', async () => {
    try {
      if (userRole !== 'driver') {
        socket.emit('error', { message: 'Only drivers can go online as a driver' });
        return;
      }

      const driverProfile = await DriverProfile.findOne({
        user: userId,
        isApproved: true,
      });

      if (!driverProfile) {
        socket.emit('error', { message: 'Driver profile not found or not approved' });
        return;
      }

      // Join driver pool room
      socket.join('drivers_online');

      // Add to Redis set
      await redisClient.sadd('drivers:online', userId);
      await redisClient.setex(`online:${userId}`, ONLINE_TTL, '1');

      await User.findByIdAndUpdate(userId, { isOnline: true });

      socket.emit('driver:online:success', { message: 'You are now online' });
      logger.info(`Driver ${userId} went online`);
    } catch (error) {
      logger.error('driver:online error:', error.message);
      socket.emit('error', { message: 'Failed to go online' });
    }
  });

  /**
   * driver:offline - Driver goes offline and leaves driver pool
   */
  socket.on('driver:offline', async () => {
    try {
      // Leave driver pool room
      socket.leave('drivers_online');

      // Remove from Redis set
      await redisClient.srem('drivers:online', userId);

      await User.findByIdAndUpdate(userId, { isOnline: false, lastSeen: new Date() });

      socket.emit('driver:offline:success', { message: 'You are now offline' });
      logger.info(`Driver ${userId} went offline`);
    } catch (error) {
      logger.error('driver:offline error:', error.message);
    }
  });

}

module.exports = registerPresenceHandlers;

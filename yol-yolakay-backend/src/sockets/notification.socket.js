'use strict';

const redisClient = require('../config/redis');
const Notification = require('../models/Notification');
const logger = require('../utils/logger');

/**
 * Register notification-related socket event handlers
 * @param {Object} socket - Socket.io socket instance
 * @param {Object} io - Socket.io server instance
 */
function registerNotificationHandlers(socket, io) {
  const userId = socket.user?.userId;

  /**
   * notification:get-unread - Get count of unread notifications
   */
  socket.on('notification:get-unread', async () => {
    try {
      const count = await Notification.countDocuments({
        recipient: userId,
        isRead: false,
      });

      socket.emit('notification:unread-count', { count });
    } catch (error) {
      logger.error('notification:get-unread error:', error.message);
    }
  });

  /**
   * notification:mark-read - Mark a notification as read
   * Data: { notificationId }
   */
  socket.on('notification:mark-read', async ({ notificationId }) => {
    try {
      if (!notificationId) return;

      await Notification.findOneAndUpdate(
        { _id: notificationId, recipient: userId },
        { isRead: true, readAt: new Date() }
      );

      // Send updated unread count
      const count = await Notification.countDocuments({
        recipient: userId,
        isRead: false,
      });

      socket.emit('notification:unread-count', { count });
    } catch (error) {
      logger.error('notification:mark-read error:', error.message);
    }
  });
}

/**
 * Helper: Emit notification to user via socket if they are online
 * This is exported for use in controllers/services
 *
 * @param {Object} io - Socket.io server instance
 * @param {string} userId - Target user ID
 * @param {Object} notification - Notification object
 */
async function emitNotification(io, userId, notification) {
  try {
    // Check if user is online in Redis
    const isOnline = await redisClient.get(`online:${userId.toString()}`);

    if (isOnline) {
      io.to(userId.toString()).emit('notification:new', { notification });
      logger.debug(`Real-time notification emitted to user ${userId}`);
      return true;
    } else {
      logger.debug(`User ${userId} offline, notification stored in DB only`);
      return false;
    }
  } catch (error) {
    logger.error('emitNotification error:', error.message);
    return false;
  }
}

module.exports = registerNotificationHandlers;
module.exports.emitNotification = emitNotification;

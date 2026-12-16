'use strict';

const Notification = require('../models/Notification');
const { markNotificationRead } = require('../services/notificationService');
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
  socket.on('notification:mark-read', async (payload) => {
    try {
      const notificationId = payload?.notificationId;
      if (!notificationId) return;

      await markNotificationRead(io, { _id: notificationId, recipient: userId });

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

module.exports = registerNotificationHandlers;

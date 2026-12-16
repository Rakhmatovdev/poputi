'use strict';

const Notification = require('../models/Notification');
const logger = require('../utils/logger');
const { sendPush } = require('./pushService');

/**
 * Create a notification in MongoDB
 * @param {Object} params
 * @param {string} params.recipient - User ObjectId
 * @param {string} params.type - Notification type
 * @param {string} params.title - Title
 * @param {string} params.body - Body text
 * @param {Object} [params.data={}] - Additional data
 * @returns {Promise<Object>} Created notification
 */
async function createNotification({ recipient, type, title, body, data = {} }) {
  try {
    const notification = await Notification.create({
      recipient,
      type,
      title,
      body,
      data,
    });
    logger.debug(`Notification created: ${notification._id} for user ${recipient}`);
    return notification;
  } catch (error) {
    logger.error('Failed to create notification:', error.message);
    throw error;
  }
}

/**
 * Send notification to active sockets in the recipient's personal room
 * @param {Object} io - Socket.io instance
 * @param {string} userId - User ID to send to
 * @param {Object} notification - Notification object
 */
function sendToSocket(io, userId, notification) {
  io?.to(userId.toString()).emit('notification:new', { notification });
}

function notifyNotificationChange(io, recipient) {
  io?.to(recipient.toString()).emit('notification:updated');
}

async function markNotificationRead(io, filter) {
  const notification = await Notification.findOneAndUpdate(
    { ...filter, isRead: { $ne: true } },
    { isRead: true, readAt: new Date() },
    { new: true }
  );
  if (notification) notifyNotificationChange(io, filter.recipient);
  return notification;
}

/**
 * Full notification flow: create in DB + send via socket
 * @param {Object} io - Socket.io instance
 * @param {Object} params - Notification params
 * @param {string} params.recipient - User ObjectId string
 * @param {string} params.type - Notification type
 * @param {string} params.title - Title
 * @param {string} params.body - Body
 * @param {Object} [params.data={}] - Additional data
 * @returns {Promise<Object>} Created notification
 */
async function notify(io, { recipient, type, title, body, data = {} }) {
  const notification = await createNotification({ recipient, type, title, body, data });
  sendToSocket(io, recipient, notification);
  void sendPush(notification).catch(() => logger.warn('FCM delivery failed'));
  return notification;
}

module.exports = {
  createNotification,
  sendToSocket,
  notifyNotificationChange,
  markNotificationRead,
  notify,
};

'use strict';

const Notification = require('../models/Notification');
const redisClient = require('../config/redis');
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
 * Send notification to user via Socket.io if online
 * @param {Object} io - Socket.io instance
 * @param {string} userId - User ID to send to
 * @param {Object} notification - Notification object
 */
async function sendToSocket(io, userId, notification) {
  if (!io) return;
  try {
    // Check if user is online in Redis
    const isOnline = await redisClient.get(`online:${userId}`);

    if (isOnline) {
      io.to(userId.toString()).emit('notification:new', {
        notification,
      });
      logger.debug(`Socket notification sent to user ${userId}`);
    } else {
      logger.debug(`User ${userId} is offline, notification saved to DB only`);
    }
  } catch (error) {
    logger.error('Failed to send socket notification:', error.message);
  }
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
  await sendToSocket(io, recipient, notification);
  void sendPush(notification).catch(() => logger.warn('FCM delivery failed'));
  return notification;
}

module.exports = {
  createNotification,
  sendToSocket,
  notify,
};

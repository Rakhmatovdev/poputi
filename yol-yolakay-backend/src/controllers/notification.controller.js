'use strict';

const Notification = require('../models/Notification');
const { success, error, paginated } = require('../utils/apiResponse');
const { markNotificationRead, notifyNotificationChange } = require('../services/notificationService');

/**
 * GET /api/notifications
 * Get paginated notifications for current user
 */
async function getNotifications(req, res, next) {
  try {
    const page = Math.max(1, parseInt(req.query.page) || 1);
    const limit = Math.min(50, Math.max(1, parseInt(req.query.limit) || 20));
    const skip = (page - 1) * limit;
    const unreadOnly = req.query.unread === 'true';

    const query = { recipient: req.user._id };
    if (unreadOnly) {
      query.isRead = false;
    }

    const [notifications, total] = await Promise.all([
      Notification.find(query)
        .sort({ createdAt: -1, _id: -1 })
        .skip(skip)
        .limit(limit),
      Notification.countDocuments(query),
    ]);

    return paginated(res, notifications, total, page, limit, 'Notifications retrieved');
  } catch (err) {
    next(err);
  }
}

/**
 * GET /api/notifications/unread-count
 * Get unread notification count for current user
 */
async function getUnreadCount(req, res, next) {
  try {
    const unreadCount = await Notification.countDocuments({
      recipient: req.user._id,
      isRead: false,
    });

    return success(res, { unreadCount }, 'Unread notification count retrieved');
  } catch (err) {
    next(err);
  }
}
/**
 * PATCH /api/notifications/:id/read
 * Mark a single notification as read
 */
async function markRead(req, res, next) {
  try {
    const filter = { _id: req.params.id, recipient: req.user._id };
    const updated = await markNotificationRead(req.app.get('io'), filter);
    const notification = updated ?? await Notification.findOne(filter);

    if (!notification) {
      return error(res, 'Notification not found', 404);
    }

    return success(res, { notification }, 'Notification marked as read');
  } catch (err) {
    next(err);
  }
}

/**
 * PATCH /api/notifications/read-all
 * Mark all notifications as read
 */
async function markAllRead(req, res, next) {
  try {
    const result = await Notification.updateMany(
      { recipient: req.user._id, isRead: false },
      { isRead: true, readAt: new Date() }
    );
    if (result.modifiedCount > 0) notifyNotificationChange(req.app.get('io'), req.user._id);

    return success(
      res,
      { modifiedCount: result.modifiedCount },
      `${result.modifiedCount} notifications marked as read`
    );
  } catch (err) {
    next(err);
  }
}

/**
 * DELETE /api/notifications/:id
 * Delete a notification
 */
async function deleteNotification(req, res, next) {
  try {
    const notification = await Notification.findOneAndDelete({
      _id: req.params.id,
      recipient: req.user._id,
    });

    if (!notification) {
      return error(res, 'Notification not found', 404);
    }

    notifyNotificationChange(req.app.get('io'), req.user._id);
    return success(res, null, 'Notification deleted successfully');
  } catch (err) {
    next(err);
  }
}

module.exports = {
  getNotifications,
  getUnreadCount,
  markRead,
  markAllRead,
  deleteNotification,
};

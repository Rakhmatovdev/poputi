'use strict';

const Joi = require('joi');
const User = require('../models/User');
const DriverProfile = require('../models/DriverProfile');
const Ride = require('../models/Ride');
const Notification = require('../models/Notification');
const Role = require('../models/Role');
const AuditLog = require('../models/AuditLog');
const redisClient = require('../config/redis');
const notificationService = require('../services/notificationService');
const { success, error, paginated } = require('../utils/apiResponse');
const logger = require('../utils/logger');
const { writeAuditLog } = require('../utils/auditLog');

const PROTECTED_ROLE_NAMES = ['user', 'driver', 'admin', 'moderator'];

const roleSchema = Joi.object({
  name: Joi.string().trim().lowercase().min(2).max(40).pattern(/^[a-z0-9_-]+$/).required().messages({
    'string.pattern.base': 'Role name may only contain lowercase letters, numbers, - and _',
  }),
  permissions: Joi.array().items(Joi.string().trim().max(60)).max(100).default([]),
  description: Joi.string().trim().max(500).allow('', null),
});

const roleUpdateSchema = Joi.object({
  permissions: Joi.array().items(Joi.string().trim().max(60)).max(100),
  description: Joi.string().trim().max(500).allow('', null),
});

const bulkNotificationSchema = Joi.object({
  title: Joi.string().trim().min(1).max(150).required(),
  body: Joi.string().trim().min(1).max(1000).required(),
  type: Joi.string().trim().max(50),
  sendToAll: Joi.boolean().default(false),
  userIds: Joi.array().items(Joi.string().pattern(/^[0-9a-fA-F]{24}$/)).max(1000),
  data: Joi.object().unknown(true),
});

async function scanKeys(pattern) {
  const keys = [];
  let cursor = '0';

  do {
    const [nextCursor, batch] = await redisClient.scan(cursor, 'MATCH', pattern, 'COUNT', 100);
    cursor = nextCursor;
    keys.push(...batch);
  } while (cursor !== '0');

  return keys;
}

/**
 * GET /api/admin/stats/dashboard
 * Get platform-wide statistics
 */
async function getDashboardStats(req, res, next) {
  try {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const tomorrow = new Date(today);
    tomorrow.setDate(tomorrow.getDate() + 1);

    const [
      totalUsers,
      totalDrivers,
      approvedDrivers,
      totalRides,
      ridesByStatus,
      todayUsers,
      todayRides,
      onlineDriversCount,
    ] = await Promise.all([
      User.countDocuments({ role: { $in: ['user', 'driver'] } }),
      DriverProfile.countDocuments(),
      DriverProfile.countDocuments({ isApproved: true }),
      Ride.countDocuments(),
      Ride.aggregate([
        { $group: { _id: '$status', count: { $sum: 1 } } },
      ]),
      User.countDocuments({ createdAt: { $gte: today, $lt: tomorrow } }),
      Ride.countDocuments({ createdAt: { $gte: today, $lt: tomorrow } }),
      redisClient.scard('drivers:online'),
    ]);

    // Format rides by status
    const ridesStatusMap = {};
    ridesByStatus.forEach((item) => {
      ridesStatusMap[item._id] = item.count;
    });

    const stats = {
      users: {
        total: totalUsers,
        today: todayUsers,
      },
      drivers: {
        total: totalDrivers,
        approved: approvedDrivers,
        pending: totalDrivers - approvedDrivers,
        online: onlineDriversCount || 0,
      },
      rides: {
        total: totalRides,
        today: todayRides,
        byStatus: {
          pending: ridesStatusMap.pending || 0,
          offered: ridesStatusMap.offered || 0,
          accepted: ridesStatusMap.accepted || 0,
          in_progress: ridesStatusMap.in_progress || 0,
          completed: ridesStatusMap.completed || 0,
          cancelled: ridesStatusMap.cancelled || 0,
        },
      },
      timestamp: new Date(),
    };

    return success(res, { stats }, 'Dashboard stats retrieved');
  } catch (err) {
    next(err);
  }
}

/**
 * GET /api/admin/users/online
 * Get list of online users
 */
async function getOnlineUsers(req, res, next) {
  try {
    // Get all online user IDs from Redis
    const onlineDriverIds = await redisClient.smembers('drivers:online');

    // Get additional online users from Redis keys
    const keys = await scanKeys('online:*');
    const onlineUserIds = keys.map((key) => key.replace('online:', ''));

    // Merge and deduplicate
    const allOnlineIds = [...new Set([...onlineUserIds, ...onlineDriverIds])];

    const onlineUsers = await User.find({
      _id: { $in: allOnlineIds },
    }).select('firstName lastName phoneNumber role avatar isOnline lastSeen');

    return success(res, { onlineUsers, count: onlineUsers.length }, 'Online users retrieved');
  } catch (err) {
    next(err);
  }
}

/**
 * GET /api/admin/search
 * Global search across users, drivers, and rides
 */
async function globalSearch(req, res, next) {
  try {
    const { q } = req.query;

    if (!q || q.trim().length < 2) {
      return error(res, 'Search query must be at least 2 characters', 400);
    }

    const searchQuery = { $text: { $search: q } };

    const [users, drivers, rides] = await Promise.all([
      User.find(searchQuery)
        .select('firstName lastName phoneNumber role isActive')
        .limit(10),
      DriverProfile.find(searchQuery)
        .populate('user', 'firstName lastName phoneNumber')
        .limit(10),
      Ride.find(searchQuery)
        .populate('passenger', 'firstName lastName phoneNumber')
        .limit(10),
    ]);

    return success(
      res,
      {
        results: {
          users: { data: users, count: users.length },
          drivers: { data: drivers, count: drivers.length },
          rides: { data: rides, count: rides.length },
        },
        query: q,
      },
      'Search completed'
    );
  } catch (err) {
    next(err);
  }
}

/**
 * GET /api/admin/roles
 * List all roles
 */
async function getRoles(req, res, next) {
  try {
    const roles = await Role.find().sort({ name: 1 });
    return success(res, { roles }, 'Roles retrieved');
  } catch (err) {
    next(err);
  }
}

/**
 * POST /api/admin/roles
 * Create a new role
 */
async function createRole(req, res, next) {
  try {
    const { error: validationError, value } = roleSchema.validate(req.body, {
      abortEarly: false,
      stripUnknown: true,
    });
    if (validationError) {
      const messages = validationError.details.map((d) => d.message.replace(/"/g, "'"));
      return error(res, `Validation failed: ${messages.join('; ')}`, 400);
    }

    const { name, permissions, description } = value;

    const existing = await Role.findOne({ name });
    if (existing) {
      return error(res, `Role '${name}' already exists`, 409);
    }

    const role = await Role.create({ name, permissions, description });
    logger.info(`Role '${name}' created by admin ${req.user._id}`);

    return success(res, { role }, 'Role created successfully', 201);
  } catch (err) {
    next(err);
  }
}

/**
 * PUT /api/admin/roles/:id
 * Update role permissions
 */
async function updateRole(req, res, next) {
  try {
    const { error: validationError, value } = roleUpdateSchema.validate(req.body, {
      abortEarly: false,
      stripUnknown: true,
    });
    if (validationError) {
      const messages = validationError.details.map((d) => d.message.replace(/"/g, "'"));
      return error(res, `Validation failed: ${messages.join('; ')}`, 400);
    }

    const existingRole = await Role.findById(req.params.id);
    if (!existingRole) {
      return error(res, 'Role not found', 404);
    }

    const updates = { ...value };
    if (PROTECTED_ROLE_NAMES.includes(existingRole.name) && 'permissions' in updates) {
      return error(res, 'Permissions of default roles cannot be changed', 400);
    }

    const role = await Role.findByIdAndUpdate(
      req.params.id,
      updates,
      { new: true, runValidators: true }
    );

    logger.info(`Role ${role.name} updated by admin ${req.user._id}`);
    return success(res, { role }, 'Role updated successfully');
  } catch (err) {
    next(err);
  }
}

/**
 * DELETE /api/admin/roles/:id
 * Delete a custom role
 */
async function deleteRole(req, res, next) {
  try {
    const role = await Role.findById(req.params.id);
    if (!role) {
      return error(res, 'Role not found', 404);
    }

    const protectedRoles = ['user', 'driver', 'admin', 'moderator'];
    if (protectedRoles.includes(role.name)) {
      return error(res, 'Default roles cannot be deleted', 400);
    }

    await role.deleteOne();
    logger.info(`Role ${role.name} deleted by admin ${req.user._id}`);

    return success(res, null, 'Role deleted successfully');
  } catch (err) {
    next(err);
  }
}

/**
 * GET /api/admin/rides
 * List rides for admin dashboard
 */
async function getRides(req, res, next) {
  try {
    const page = Math.max(1, parseInt(req.query.page) || 1);
    const limit = Math.min(100, Math.max(1, parseInt(req.query.limit) || 20));
    const skip = (page - 1) * limit;
    const { status, dateFrom, dateTo } = req.query;

    const query = {};
    if (status) query.status = status;
    if (dateFrom || dateTo) {
      query.createdAt = {};
      if (dateFrom) query.createdAt.$gte = new Date(dateFrom);
      if (dateTo) query.createdAt.$lte = new Date(dateTo);
    }

    const [rides, total] = await Promise.all([
      Ride.find(query)
        .populate('passenger', 'firstName lastName phoneNumber avatar')
        .populate({
          path: 'acceptedOffer',
          populate: { path: 'driver', select: 'firstName lastName phoneNumber avatar' },
        })
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit),
      Ride.countDocuments(query),
    ]);

    return paginated(res, rides, total, page, limit, 'Rides retrieved');
  } catch (err) {
    next(err);
  }
}
/**
 * POST /api/admin/notifications/bulk
 * Send bulk notification to all or selected users
 */
async function sendBulkNotification(req, res, next) {
  try {
    const { error: validationError, value } = bulkNotificationSchema.validate(req.body, {
      abortEarly: false,
      stripUnknown: true,
    });
    if (validationError) {
      const messages = validationError.details.map((d) => d.message.replace(/"/g, "'"));
      return error(res, `Validation failed: ${messages.join('; ')}`, 400);
    }

    const { title, body, type, userIds, sendToAll, data } = value;

    let targetUsers;

    if (sendToAll) {
      // Send to all active users
      targetUsers = await User.find({ isActive: true }).select('_id');
    } else if (userIds && userIds.length > 0) {
      targetUsers = userIds.map((id) => ({ _id: id }));
    } else {
      return error(res, 'Specify userIds or set sendToAll=true', 400);
    }

    const io = req.app.get('io');
    let sentCount = 0;
    const errors = [];

    // Process in batches of 100 to avoid memory issues
    const batchSize = 100;
    for (let i = 0; i < targetUsers.length; i += batchSize) {
      const batch = targetUsers.slice(i, i + batchSize);

      await Promise.allSettled(
        batch.map(async (userRef) => {
          try {
            await notificationService.notify(io, {
              recipient: userRef._id,
              type: type || 'system',
              title,
              body,
              data: data || {},
            });
            sentCount++;
          } catch (e) {
            errors.push({ userId: userRef._id, error: e.message });
          }
        })
      );
    }

    logger.info(`Bulk notification sent by admin ${req.user._id}: ${sentCount}/${targetUsers.length} successful`);

    return success(
      res,
      {
        totalTargeted: targetUsers.length,
        sentCount,
        failedCount: errors.length,
        errors: errors.slice(0, 10), // Return first 10 errors max
      },
      `Bulk notification sent to ${sentCount} users`
    );
  } catch (err) {
    next(err);
  }
}

/**
 * GET /api/admin/audit-logs
 * List admin audit log entries
 */
async function getAuditLogs(req, res, next) {
  try {
    const page = Math.max(1, parseInt(req.query.page) || 1);
    const limit = Math.min(100, Math.max(1, parseInt(req.query.limit) || 20));
    const skip = (page - 1) * limit;
    const { action, entityType } = req.query;

    const query = {};
    if (action) query.action = action;
    if (entityType) query.entityType = entityType;

    const [logs, total] = await Promise.all([
      AuditLog.find(query)
        .populate('actor', 'firstName lastName phoneNumber role')
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit),
      AuditLog.countDocuments(query),
    ]);

    return paginated(res, logs, total, page, limit, 'Audit logs retrieved');
  } catch (err) {
    next(err);
  }
}
module.exports = {
  getDashboardStats,
  getOnlineUsers,
  globalSearch,
  getRoles,
  createRole,
  updateRole,
  deleteRole,
  getRides,
  sendBulkNotification,
  getAuditLogs,
};

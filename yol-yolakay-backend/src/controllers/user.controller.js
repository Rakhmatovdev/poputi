'use strict';

const mongoose = require('mongoose');
const User = require('../models/User');
const PushDevice = require('../models/PushDevice');
const Offer = require('../models/Offer');
const redisClient = require('../config/redis');
const { ACTIVE, fail } = require('../services/rideLifecycle');
const Role = require('../models/Role');
const Ride = require('../models/Ride');
const { success, error, paginated } = require('../utils/apiResponse');
const logger = require('../utils/logger');
const { writeAuditLog } = require('../utils/auditLog');

/**
 * GET /api/users/me
 * Get current user's profile
 */
async function getMe(req, res, next) {
  try {
    const user = await User.findById(req.user._id).select('-passportSeries');
    if (!user) {
      return error(res, 'User not found', 404);
    }
    return success(res, { user }, 'Profile retrieved successfully');
  } catch (err) {
    next(err);
  }
}

/**
 * PUT /api/users/complete-profile
 * Complete user profile after registration
 */
async function completeProfile(req, res, next) {
  try {
    const { firstName, lastName, birthMonth, passportSeries } = req.body;

    const user = await User.findByIdAndUpdate(
      req.user._id,
      {
        firstName,
        lastName,
        birthMonth,
        passportSeries,
        isVerified: true,
      },
      { new: true, runValidators: true }
    ).select('-passportSeries');

    if (!user) {
      return error(res, 'User not found', 404);
    }

    logger.info(`Profile completed for user: ${user._id}`);
    return success(res, { user }, 'Profile completed successfully');
  } catch (err) {
    next(err);
  }
}

/**
 * PUT /api/users/update-profile
 * Update user profile
 */
async function updateProfile(req, res, next) {
  try {
    const allowedFields = ['firstName', 'lastName', 'fcmToken', 'gender'];
    const updates = {};

    allowedFields.forEach((field) => {
      if (req.body[field] !== undefined) {
        if (field === 'gender' && !['male', 'female', null, ''].includes(req.body[field])) return;
        updates[field] = req.body[field] === '' ? null : req.body[field];
      }
    });

    // Handle avatar upload if file was uploaded
    if (req.file) {
      updates.avatar = `/uploads/${req.file.filename}`;
    }

    const user = await User.findByIdAndUpdate(req.user._id, updates, {
      new: true,
      runValidators: true,
    }).select('-passportSeries');

    if (!user) {
      return error(res, 'User not found', 404);
    }

    return success(res, { user }, 'Profile updated successfully');
  } catch (err) {
    next(err);
  }
}

/**
 * PATCH /api/users/settings/language
 * Update preferred language
 */
async function updateLanguage(req, res, next) {
  try {
    const { preferredLanguage } = req.body;

    const validLanguages = ['uz', 'uz-Cyrl', 'ru', 'en'];
    if (!validLanguages.includes(preferredLanguage)) {
      return error(res, `Invalid language. Supported: ${validLanguages.join(', ')}`, 400);
    }

    const user = await User.findByIdAndUpdate(
      req.user._id,
      { preferredLanguage },
      { new: true }
    ).select('-passportSeries');

    return success(res, { preferredLanguage: user.preferredLanguage }, 'Language updated successfully');
  } catch (err) {
    next(err);
  }
}

/**
 * PATCH /api/users/settings/theme
 * Update theme preference
 */
async function updateTheme(req, res, next) {
  try {
    const { themePreference } = req.body;

    const validThemes = ['light', 'dark', 'system'];
    if (!validThemes.includes(themePreference)) {
      return error(res, `Invalid theme. Supported: ${validThemes.join(', ')}`, 400);
    }

    const user = await User.findByIdAndUpdate(
      req.user._id,
      { themePreference },
      { new: true }
    ).select('-passportSeries');

    return success(res, { themePreference: user.themePreference }, 'Theme updated successfully');
  } catch (err) {
    next(err);
  }
}

/**
 * DELETE /api/users/me
 * Self-delete: soft-delete and anonymize the current user's account
 */
async function deleteMyAccount(req, res, next) {
  try {
    const userId = req.user._id;
    await mongoose.connection.transaction(async (session) => {
      const user = await User.findById(userId).session(session);
      if (!user) fail(404, 'User not found');
      if (user.role === 'admin') fail(403, 'Admin accounts cannot be self-deleted');

      const assigned = await Offer.find({ driver: userId, status: 'accepted' }).distinct('_id').session(session);
      const activeRide = await Ride.exists({
        status: { $in: ACTIVE },
        $or: [{ passenger: userId }, { acceptedOffer: { $in: assigned } }],
      }).session(session);
      if (activeRide) fail(409, 'Cannot delete account while you have an active ride');

      user.isActive = false;
      user.firstName = 'Deleted';
      user.lastName = 'User';
      user.avatar = null;
      user.birthMonth = null;
      user.passportSeries = null;
      user.fcmToken = null;
      user.isOnline = false;
      await user.save({ session });
      await PushDevice.deleteMany({ user: userId }, { session });
      await writeAuditLog(req, {
        action: 'user.self_delete', entityType: 'user', entityId: userId,
      }, session);
    });
    req.app.get('io')?.in(String(userId)).disconnectSockets(true);
    await redisClient.del(`refresh:${userId}`).catch(() => logger.warn('Could not remove inactive user refresh key'));

    return success(res, null, 'Account deleted successfully');
  } catch (err) {
    next(err);
  }
}

/**
 * GET /api/users/:id
 * Get user by ID (admin only)
 */
async function getUserById(req, res, next) {
  try {
    const user = await User.findById(req.params.id).select('-passportSeries');
    if (!user) {
      return error(res, 'User not found', 404);
    }
    return success(res, { user }, 'User retrieved successfully');
  } catch (err) {
    next(err);
  }
}

/**
 * GET /api/users
 * Get all users with pagination and search (admin only)
 */
async function getAllUsers(req, res, next) {
  try {
    const page = Math.max(1, parseInt(req.query.page) || 1);
    const limit = Math.min(100, Math.max(1, parseInt(req.query.limit) || 20));
    const skip = (page - 1) * limit;
    const search = req.query.search;
    const role = req.query.role;
    const isActive = req.query.isActive;

    const query = {};

    if (search) {
      query.$text = { $search: search };
    }

    if (role) {
      query.role = role;
    }

    if (isActive !== undefined) {
      query.isActive = isActive === 'true';
    }

    const [users, total] = await Promise.all([
      User.find(query)
        .select('-passportSeries')
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit),
      User.countDocuments(query),
    ]);

    return paginated(res, users, total, page, limit, 'Users retrieved successfully');
  } catch (err) {
    next(err);
  }
}

/**
 * PATCH /api/users/:id/block
 * Deactivate a user (admin only)
 */
async function blockUser(req, res, next) {
  try {
    const user = await User.findById(req.params.id);
    if (!user) {
      return error(res, 'User not found', 404);
    }

    // Cannot block an admin
    if (user.role === 'admin') {
      return error(res, 'Cannot block an admin user', 403);
    }

    user.isActive = false;
    await user.save();

    logger.info(`User ${user._id} blocked by admin ${req.user._id}`);

    return success(
      res,
      { userId: user._id, isActive: user.isActive },
      'User blocked successfully'
    );
  } catch (err) {
    next(err);
  }
}

/**
 * PATCH /api/users/:id/unblock
 * Reactivate a user (admin only)
 */
async function unblockUser(req, res, next) {
  try {
    const user = await User.findById(req.params.id);
    if (!user) {
      return error(res, 'User not found', 404);
    }

    user.isActive = true;
    await user.save();

    logger.info(`User ${user._id} unblocked by admin ${req.user._id}`);

    return success(
      res,
      { userId: user._id, isActive: user.isActive },
      'User unblocked successfully'
    );
  } catch (err) {
    next(err);
  }
}

/**
 * DELETE /api/users/:id
 * Delete user (admin only)
 */
async function deleteUser(req, res, next) {
  try {
    const user = await User.findById(req.params.id);
    if (!user) {
      return error(res, 'User not found', 404);
    }

    if (user.role === 'admin') {
      return error(res, 'Cannot delete an admin user', 403);
    }

    await user.deleteOne();
    logger.info(`User ${req.params.id} deleted by admin ${req.user._id}`);

    return success(res, null, 'User deleted successfully');
  } catch (err) {
    next(err);
  }
}

/**
 * PATCH /api/users/:id/admin
 * Update user role/status from admin panel
 */
async function updateUserAdmin(req, res, next) {
  try {
    const { role, isActive } = req.body;
    const updates = {};

    const user = await User.findById(req.params.id);
    if (!user) {
      return error(res, 'User not found', 404);
    }

    if (user.role === 'admin' && req.user._id.toString() !== user._id.toString()) {
      return error(res, 'Cannot change another admin user', 403);
    }

    if (role !== undefined) {
      const normalizedRole = String(role).trim().toLowerCase();
      const roleDoc = await Role.findOne({ name: normalizedRole });
      if (!roleDoc) {
        return error(res, 'Role not found', 400);
      }
      updates.role = normalizedRole;
    }

    if (isActive !== undefined) {
      updates.isActive = Boolean(isActive);
    }

    if (Object.keys(updates).length === 0) {
      return error(res, 'No admin updates provided', 400);
    }

    const before = { role: user.role, isActive: user.isActive };
    Object.assign(user, updates);
    await user.save();

    await writeAuditLog(req, {
      action: 'user.admin_update',
      entityType: 'user',
      entityId: user._id,
      metadata: { before, after: { role: user.role, isActive: user.isActive } },
    });

    logger.info(`User ${user._id} updated by admin ${req.user._id}`);
    return success(res, { user: user.toJSON() }, 'User updated successfully');
  } catch (err) {
    next(err);
  }
}
async function updateSafetySettings(req, res, next) {
  try {
    const { emergencyContacts, autoShareSos, gender } = req.body || {};
    const updates = {};

    if (emergencyContacts !== undefined) {
      if (!Array.isArray(emergencyContacts) || emergencyContacts.length > 3) {
        return error(res, 'Maximum 3 emergency contacts allowed', 400);
      }
      const cleaned = [];
      for (const item of emergencyContacts) {
        const name = typeof item?.name === 'string' ? item.name.trim().slice(0, 60) : '';
        const phoneNumber = typeof item?.phoneNumber === 'string' ? item.phoneNumber.trim().slice(0, 25) : '';
        if (!name || !/^\+?\d{7,15}$/.test(phoneNumber.replace(/[\s()-]/g, ''))) {
          return error(res, 'Each contact must include valid name and phone number', 400);
        }
        cleaned.push({ name, phoneNumber });
      }
      updates.emergencyContacts = cleaned;
    }

    if (autoShareSos !== undefined) {
      updates.autoShareSos = Boolean(autoShareSos);
    }

    if (gender !== undefined) {
      if (!['male', 'female', null, ''].includes(gender)) {
        return error(res, 'Invalid gender value', 400);
      }
      updates.gender = gender === '' ? null : gender;
    }

    const user = await User.findByIdAndUpdate(req.user._id, updates, {
      new: true,
      runValidators: true,
    }).select('-passportSeries');

    return success(res, { user }, 'Safety settings updated successfully');
  } catch (err) {
    next(err);
  }
}

async function getBlockedUsers(req, res, next) {
  try {
    const user = await User.findById(req.user._id)
      .select('blockedUsers')
      .populate('blockedUsers', 'firstName lastName phoneNumber avatar role');
    return success(res, { blockedUsers: user?.blockedUsers || [] });
  } catch (err) {
    next(err);
  }
}

async function blockPeer(req, res, next) {
  try {
    const { targetUserId } = req.params;
    if (!mongoose.isValidObjectId(targetUserId)) {
      return error(res, 'Invalid user id', 400);
    }
    if (String(targetUserId) === String(req.user._id)) {
      return error(res, 'Cannot block yourself', 400);
    }
    const targetExists = await User.exists({ _id: targetUserId });
    if (!targetExists) {
      return error(res, 'User not found', 404);
    }

    const user = await User.findByIdAndUpdate(
      req.user._id,
      { $addToSet: { blockedUsers: targetUserId } },
      { new: true }
    )
      .select('blockedUsers')
      .populate('blockedUsers', 'firstName lastName phoneNumber avatar role');

    return success(res, { blockedUsers: user?.blockedUsers || [] }, 'User blocked');
  } catch (err) {
    next(err);
  }
}

async function unblockPeer(req, res, next) {
  try {
    const { targetUserId } = req.params;
    if (!mongoose.isValidObjectId(targetUserId)) {
      return error(res, 'Invalid user id', 400);
    }
    const user = await User.findByIdAndUpdate(
      req.user._id,
      { $pull: { blockedUsers: targetUserId } },
      { new: true }
    )
      .select('blockedUsers')
      .populate('blockedUsers', 'firstName lastName phoneNumber avatar role');

    return success(res, { blockedUsers: user?.blockedUsers || [] }, 'User unblocked');
  } catch (err) {
    next(err);
  }
}

module.exports = {
  getMe,
  completeProfile,
  updateProfile,
  updateLanguage,
  updateTheme,
  updateSafetySettings,
  getBlockedUsers,
  blockPeer,
  unblockPeer,
  deleteMyAccount,
  getUserById,
  getAllUsers,
  updateUserAdmin,
  blockUser,
  unblockUser,
  deleteUser,
};


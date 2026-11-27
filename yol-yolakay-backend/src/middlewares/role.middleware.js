'use strict';

const { error } = require('../utils/apiResponse');
const Role = require('../models/Role');
const logger = require('../utils/logger');

/**
 * Permission check middleware factory
 * @param {string} permission - The permission string to check (e.g. 'user:read', 'ride:create')
 */
const checkPermission = (permission) => {
  return async (req, res, next) => {
    try {
      if (!req.user) {
        return error(res, 'Authentication required', 401);
      }

      const userRole = req.user.role;

      // Fetch role from DB with permissions
      const roleDoc = await Role.findOne({ name: userRole });

      if (!roleDoc) {
        // Fallback: if no Role doc found, only allow admin
        if (userRole === 'admin') {
          return next();
        }
        return error(res, 'Role not found', 403);
      }

      const permissions = roleDoc.permissions || [];

      // Wildcard permission grants everything
      if (permissions.includes('*')) {
        return next();
      }

      // Check specific permission
      if (permissions.includes(permission)) {
        return next();
      }

      logger.warn(`Permission denied: user ${req.user._id} (${userRole}) tried to access ${permission}`);
      return error(res, `Permission denied. Required: ${permission}`, 403);
    } catch (err) {
      logger.error('Role middleware error:', err.message);
      return error(res, 'Authorization check failed', 500);
    }
  };
};

/**
 * Simple role check - requires user to have one of the specified roles
 * @param {...string} roles - Allowed roles
 */
const requireRole = (...roles) => {
  return (req, res, next) => {
    if (!req.user) {
      return error(res, 'Authentication required', 401);
    }

    if (!roles.includes(req.user.role)) {
      return error(res, `Access denied. Required roles: ${roles.join(', ')}`, 403);
    }

    next();
  };
};


/**
 * Permission check with role fallback for legacy/default roles.
 * Admin always passes; listed fallback roles pass when Role documents are not granular enough yet.
 */
const requirePermissionOrRole = (permission, ...fallbackRoles) => {
  return async (req, res, next) => {
    if (!req.user) {
      return error(res, 'Authentication required', 401);
    }

    if (req.user.role === 'admin' || fallbackRoles.includes(req.user.role)) {
      return next();
    }

    return checkPermission(permission)(req, res, next);
  };
};
module.exports = { checkPermission, requireRole, requirePermissionOrRole };

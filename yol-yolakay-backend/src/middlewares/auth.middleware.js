'use strict';

const { verifyToken } = require('../utils/generateToken');
const { pilotAllows } = require('../config/pilot');
const { error } = require('../utils/apiResponse');
const User = require('../models/User');
const logger = require('../utils/logger');

/**
 * Authentication middleware
 * Verifies JWT Bearer token and attaches req.user
 */
const authenticate = async (req, res, next) => {
  try {
    const authHeader = req.headers.authorization;

    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return error(res, 'Access token is required', 401);
    }

    const token = authHeader.split(' ')[1];

    if (!token) {
      return error(res, 'Access token is missing', 401);
    }

    const decoded = verifyToken(token, process.env.JWT_ACCESS_SECRET);

    if (!decoded) {
      return error(res, 'Invalid or expired access token', 401);
    }

    // Fetch fresh user from DB
    const user = await User.findById(decoded.userId).select('-passportSeries');

    if (!user) {
      return error(res, 'User not found', 401);
    }

    if (!user.isActive || !pilotAllows(user.phoneNumber)) {
      return error(res, 'Account is suspended. Please contact support.', 403);
    }

    req.user = user;
    next();
  } catch (err) {
    logger.error('Auth middleware error:', err.message);
    return error(res, 'Authentication failed', 401);
  }
};

module.exports = authenticate;

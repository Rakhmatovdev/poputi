'use strict';

const jwt = require('jsonwebtoken');
const logger = require('./logger');

/**
 * Generate an access token (short-lived)
 * @param {Object} payload - { userId, role }
 * @returns {string} JWT access token
 */
function generateAccessToken(payload) {
  return jwt.sign(payload, process.env.JWT_ACCESS_SECRET, {
    expiresIn: process.env.JWT_ACCESS_EXPIRE || '15m',
    issuer: 'yol-yolakay',
    audience: 'yol-yolakay-client',
  });
}

/**
 * Generate a refresh token (long-lived)
 * @param {Object} payload - { userId, role }
 * @returns {string} JWT refresh token
 */
function generateRefreshToken(payload) {
  return jwt.sign(payload, process.env.JWT_REFRESH_SECRET, {
    expiresIn: process.env.JWT_REFRESH_EXPIRE || '30d',
    issuer: 'yol-yolakay',
    audience: 'yol-yolakay-client',
  });
}

/**
 * Verify a JWT token
 * @param {string} token - JWT token to verify
 * @param {string} secret - Secret to verify against
 * @returns {Object|null} Decoded payload or null if invalid
 */
function verifyToken(token, secret) {
  try {
    return jwt.verify(token, secret, {
      issuer: 'yol-yolakay',
      audience: 'yol-yolakay-client',
    });
  } catch (err) {
    logger.warn('Token verification failed:', err.message);
    return null;
  }
}

/**
 * Decode a JWT token without verification
 * @param {string} token
 * @returns {Object|null}
 */
function decodeToken(token) {
  try {
    return jwt.decode(token);
  } catch (err) {
    return null;
  }
}

module.exports = {
  generateAccessToken,
  generateRefreshToken,
  verifyToken,
  decodeToken,
};

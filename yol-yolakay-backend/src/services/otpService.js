'use strict';

const redisClient = require('../config/redis');
const { randomInt } = require('node:crypto');

const OTP_TTL_SECONDS = 120; // 2 minutes

/**
 * Generate a random 4-digit OTP
 * @returns {string} 4-digit OTP
 */
function generateOTP() {
  return randomInt(1000, 10000).toString();
}

/**
 * Save OTP to Redis with 2-minute TTL
 * @param {string} phoneNumber - User's phone number
 * @param {string} otp - The OTP to save
 */
async function saveOTP(phoneNumber, otp) {
  const key = `otp:${phoneNumber}`;
  await redisClient.setex(key, OTP_TTL_SECONDS, `${otp}:0`);
}

/**
 * Verify OTP from Redis
 * @param {string} phoneNumber - User's phone number
 * @param {string} otp - OTP to verify
 * @returns {boolean} true if valid, false otherwise
 */
async function verifyOTP(phoneNumber, otp) {
  return (await redisClient.consumeOtp(`otp:${phoneNumber}`, otp.toString())) === 1;
}

/**
 * Check if an OTP exists for a phone number (for rate limiting check)
 * @param {string} phoneNumber
 * @returns {boolean}
 */
async function hasActiveOTP(phoneNumber) {
  const key = `otp:${phoneNumber}`;
  const ttl = await redisClient.ttl(key);
  return ttl > 0;
}

/**
 * Get remaining TTL for an OTP
 * @param {string} phoneNumber
 * @returns {number} seconds remaining
 */
async function getOTPTTL(phoneNumber) {
  const key = `otp:${phoneNumber}`;
  return await redisClient.ttl(key);
}

module.exports = {
  generateOTP,
  saveOTP,
  verifyOTP,
  hasActiveOTP,
  getOTPTTL,
};

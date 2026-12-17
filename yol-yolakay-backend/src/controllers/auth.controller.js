'use strict';

const Joi = require('joi');
const { randomUUID } = require('node:crypto');
const User = require('../models/User');
const PushDevice = require('../models/PushDevice');
const DriverProfile = require('../models/DriverProfile');
const { generateOTP, saveOTP, verifyOTP, getOTPTTL } = require('../services/otpService');
const { sendSMS, isMockOTP } = require('../services/smsService');
const { getMessage } = require('../services/i18nService');
const { generateAccessToken, generateRefreshToken, verifyToken } = require('../utils/generateToken');
const { success, error } = require('../utils/apiResponse');
const redisClient = require('../config/redis');
const { pilotAllows } = require('../config/pilot');
const logger = require('../utils/logger');

const DEMO_ACCOUNTS = {
  '+998901234567': { role: 'user', firstName: 'Demo', lastName: "Yo'lovchi" },
  '+998912345678': { role: 'driver', firstName: 'Demo', lastName: 'Haydovchi' },
  '+998933333333': { role: 'admin', firstName: 'Demo', lastName: 'Administrator' },
};

function resolveDemoAccount(phoneNumber) {
  return isMockOTP()
    ? DEMO_ACCOUNTS[phoneNumber] || null
    : null;
}

// Validation schemas
const sendOTPSchema = Joi.object({
  phoneNumber: Joi.string()
    .pattern(/^\+998\d{9}$/)
    .required()
    .messages({
      'string.pattern.base': 'Phone number must be in format +998XXXXXXXXX',
      'any.required': 'Phone number is required',
    }),
  lang: Joi.string().valid('uz', 'ru', 'uz-Cyrl', 'en').default('uz'),
});

const verifyOTPSchema = Joi.object({
  phoneNumber: Joi.string()
    .pattern(/^\+998\d{9}$/)
    .required(),
  otp: Joi.string().length(4).pattern(/^\d+$/).required().messages({
    'string.length': 'OTP must be exactly 4 digits',
    'string.pattern.base': 'OTP must contain only digits',
    'any.required': 'OTP is required',
  }),
});

/**
 * POST /api/auth/send-otp
 * Send OTP to phone number
 */
async function sendOTP(req, res, next) {
  try {
    const { error: validationError, value } = sendOTPSchema.validate(req.body);
    if (validationError) {
      return error(res, validationError.details[0].message, 400);
    }

    const { phoneNumber, lang } = value;
    if (!pilotAllows(phoneNumber)) return error(res, 'A pilot invitation is required', 403);

    // Check if OTP already exists (cooldown)
    const existingTTL = await getOTPTTL(phoneNumber);
    if (existingTTL > 100) {
      // More than 20 seconds remaining
      return error(
        res,
        `Please wait ${existingTTL} seconds before requesting a new OTP`,
        429
      );
    }

    // Reserve this phone before contacting the provider.
    const lockKey = `otp-send:${phoneNumber}`;
    const reservation = randomUUID();
    if (!await redisClient.set(lockKey, reservation, 'EX', 30, 'NX')) {
      return error(res, 'An SMS request is already in progress', 429);
    }
    const otp = generateOTP();
    try {
      if (await getOTPTTL(phoneNumber) > 100) return error(res, 'Please wait before requesting a new OTP', 429);
      const message = getMessage(lang, 'otp.message', { code: otp });
      if (!await sendSMS(phoneNumber, message)) {
        return error(res, 'SMS could not be sent. Please try again.', 503);
      }
      await saveOTP(phoneNumber, otp);
      logger.info('OTP SMS request accepted');
    } finally {
      await redisClient.compareAndDelete(lockKey, reservation);
    }

    return success(
      res,
      {
        phoneNumber,
        expiresIn: 120,
        ...(isMockOTP() && { otp }),
      },
      'OTP sent successfully',
      200
    );
  } catch (err) {
    next(err);
  }
}

/**
 * POST /api/auth/verify-otp
 * Verify OTP and return tokens
 */
async function verifyOTPHandler(req, res, next) {
  try {
    const { error: validationError, value } = verifyOTPSchema.validate(req.body);
    if (validationError) {
      return error(res, validationError.details[0].message, 400);
    }

    const { phoneNumber, otp } = value;
    if (!pilotAllows(phoneNumber)) return error(res, 'A pilot invitation is required', 403);

    // Verify OTP
    const isValid = await verifyOTP(phoneNumber, otp);
    if (!isValid) {
      return error(res, 'Invalid or expired OTP', 400);
    }

    // Demo accounts are deterministic only in mock mode.
    const demoAccount = resolveDemoAccount(phoneNumber);

    let user = await User.findOne({ phoneNumber });
    const isNewUser = !user;

    if (user && !demoAccount && !user.isActive) {
      return error(res, 'This account has been deactivated. Please contact support.', 403);
    }

    if (!user) {
      user = await User.create({
        phoneNumber,
        ...(demoAccount || {}),
        isVerified: Boolean(demoAccount),
        isOnline: true,
      });
      logger.info('New user created');
    } else {
      if (demoAccount) {
        user.role = demoAccount.role;
        user.firstName = demoAccount.firstName;
        user.lastName = demoAccount.lastName;
        user.isVerified = true;
        user.isActive = true;
      }
      user.isOnline = true;
      await user.save();
    }

    if (demoAccount?.role === 'driver') {
      await DriverProfile.findOneAndUpdate(
        { user: user._id },
        {
          $set: { isApproved: true },
          $setOnInsert: {
            user: user._id,
            carBrand: 'Chevrolet Cobalt',
            carColor: 'Oq',
            carNumber: '01D777AA',
            carYear: 2023,
            totalSeats: 4,
            rating: 4.9,
          },
        },
        { upsert: true, new: true, runValidators: true }
      );
    }

    // Generate tokens
    const tokenPayload = { userId: user._id.toString(), role: user.role };
    const accessToken = generateAccessToken(tokenPayload);
    const refreshToken = generateRefreshToken(tokenPayload);

    // Store refresh token in Redis (30 days)
    await redisClient.setex(
      `refresh:${user._id}`,
      30 * 24 * 60 * 60, // 30 days in seconds
      refreshToken
    );

    logger.info(`User ${user._id} logged in`);

    return success(
      res,
      {
        accessToken,
        refreshToken,
        user: {
          _id: user._id,
          phoneNumber: user.phoneNumber,
          firstName: user.firstName,
          lastName: user.lastName,
          role: user.role,
          isVerified: user.isVerified,
          isActive: user.isActive,
          isOnline: user.isOnline,
          avatar: user.avatar,
          gender: user.gender ?? null,
          emergencyContacts: user.emergencyContacts || [],
          autoShareSos: user.autoShareSos ?? true,
          preferredLanguage: user.preferredLanguage,
          themePreference: user.themePreference,
        },
        isNewUser,
      },
      isNewUser ? 'Registration successful' : 'Login successful',
      200
    );
  } catch (err) {
    next(err);
  }
}

/**
 * POST /api/auth/refresh-token
 * Issue new access token using refresh token
 */
async function refreshToken(req, res, next) {
  try {
    const { refreshToken: token } = req.body;

    if (!token) {
      return error(res, 'Refresh token is required', 400);
    }

    const decoded = verifyToken(token, process.env.JWT_REFRESH_SECRET);
    if (!decoded) {
      return error(res, 'Invalid or expired refresh token', 401);
    }

    // Check if refresh token exists in Redis
    const storedToken = await redisClient.get(`refresh:${decoded.userId}`);
    if (!storedToken || storedToken !== token) {
      return error(res, 'Refresh token has been revoked', 401);
    }

    // Verify user still exists and is active
    const user = await User.findById(decoded.userId);
    if (!user || !user.isActive || !pilotAllows(user.phoneNumber)) {
      return error(res, 'User not found or account suspended', 401);
    }

    // Generate new access token
    const newAccessToken = generateAccessToken({
      userId: user._id.toString(),
      role: user.role,
    });

    return success(
      res,
      { accessToken: newAccessToken },
      'Access token refreshed',
      200
    );
  } catch (err) {
    next(err);
  }
}

/**
 * POST /api/auth/logout
 * Clear refresh token from Redis
 */
async function logout(req, res, next) {
  try {
    const { refreshToken: token, pushToken } = req.body;
    const decoded = typeof token === 'string' && verifyToken(token, process.env.JWT_REFRESH_SECRET);
    if (decoded && await redisClient.compareAndDelete(`refresh:${decoded.userId}`, token)) {
      if (typeof pushToken === 'string') {
        await PushDevice.deleteOne({ _id: pushToken, user: decoded.userId });
      }
      await User.findByIdAndUpdate(decoded.userId, { isOnline: false, lastSeen: new Date() });
      req.app.get('io')?.in(decoded.userId).disconnectSockets(true);
    }

    return success(res, null, 'Logged out successfully', 200);
  } catch (err) {
    next(err);
  }
}

module.exports = {
  sendOTP,
  verifyOTP: verifyOTPHandler,
  refreshToken,
  logout,
  resolveDemoAccount,
};

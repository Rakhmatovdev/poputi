'use strict';

const express = require('express');
const router = express.Router();
const authController = require('../controllers/auth.controller');
const authenticate = require('../middlewares/auth.middleware');
const { otpRateLimiter, authRateLimiter } = require('../middlewares/rateLimiter');

// POST /api/auth/send-otp
router.post('/send-otp', otpRateLimiter, authController.sendOTP);

// POST /api/auth/verify-otp
router.post('/verify-otp', authRateLimiter, authController.verifyOTP);

// POST /api/auth/refresh-token
router.post('/refresh-token', authController.refreshToken);

// POST /api/auth/logout (optionally authenticated)
router.post('/logout', authController.logout);

module.exports = router;

'use strict';

const express = require('express');
const router = express.Router();
const userController = require('../controllers/user.controller');
const authenticate = require('../middlewares/auth.middleware');
const { uploadRateLimiter } = require('../middlewares/rateLimiter');
const { requireRole, requirePermissionOrRole } = require('../middlewares/role.middleware');
const fs = require('fs');
const multer = require('multer');
const path = require('path');
const { v4: uuidv4 } = require('uuid');
const PushDevice = require('../models/PushDevice');
const { success, error } = require('../utils/apiResponse');

const uploadDir = path.join(process.cwd(), 'uploads');
fs.mkdirSync(uploadDir, { recursive: true });

// Multer config for avatar uploads
const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, uploadDir),
  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname);
    cb(null, `avatar_${uuidv4()}${ext}`);
  },
});

const upload = multer({
  storage,
  limits: { fileSize: 5 * 1024 * 1024 }, // 5MB
  fileFilter: (req, file, cb) => {
    const allowedTypes = /jpeg|jpg|png|webp/;
    const extname = allowedTypes.test(path.extname(file.originalname).toLowerCase());
    const mimetype = allowedTypes.test(file.mimetype);
    if (extname && mimetype) return cb(null, true);
    cb(new Error('Only image files (jpeg, jpg, png, webp) are allowed'));
  },
});

// All routes require authentication
router.use(authenticate);

// GET /api/users/me
router.get('/me', userController.getMe);

// PUT /api/users/complete-profile
router.put('/complete-profile', userController.completeProfile);

// PUT /api/users/update-profile
router.put('/update-profile', uploadRateLimiter, upload.single('avatar'), userController.updateProfile);

// PATCH /api/users/settings/language
router.patch('/settings/language', userController.updateLanguage);

// PATCH /api/users/settings/theme
router.patch('/settings/theme', userController.updateTheme);

// PUT /api/users/me/safety-settings
router.put('/me/safety-settings', userController.updateSafetySettings);

// GET / POST / DELETE /api/users/me/blocked
router.get('/me/blocked', userController.getBlockedUsers);
router.post('/me/block/:targetUserId', userController.blockPeer);
router.delete('/me/block/:targetUserId', userController.unblockPeer);

// DELETE /api/users/me (must be before /:id routes below)
router.delete('/me', userController.deleteMyAccount);

router.put('/me/push-device', async (req, res, next) => {
  try {
    const { token, previousToken } = req.body;
    if (typeof token !== 'string' || !/^[\w:-]{20,512}$/.test(token)) {
      return error(res, 'Invalid push token', 400);
    }
    if (typeof previousToken === 'string' && previousToken !== token) {
      await PushDevice.deleteOne({ _id: previousToken, user: req.user._id });
    }
    await PushDevice.updateOne({ _id: token }, { user: req.user._id }, { upsert: true });
    return success(res);
  } catch (err) {
    next(err);
  }
});

// Admin routes
// GET /api/users
router.get('/', requireRole('admin', 'moderator'), userController.getAllUsers);

// GET /api/users/:id
router.get('/:id', requireRole('admin', 'moderator'), userController.getUserById);

// PATCH /api/users/:id/admin
router.patch('/:id/admin', requirePermissionOrRole('users:edit', 'admin'), userController.updateUserAdmin);

// PATCH /api/users/:id/block
router.patch('/:id/block', requireRole('admin'), userController.blockUser);

// PATCH /api/users/:id/unblock
router.patch('/:id/unblock', requireRole('admin'), userController.unblockUser);

// DELETE /api/users/:id
router.delete('/:id', requireRole('admin'), userController.deleteUser);

module.exports = router;


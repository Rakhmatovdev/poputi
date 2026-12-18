'use strict';

const express = require('express');
const router = express.Router();
const driverController = require('../controllers/driver.controller');
const authenticate = require('../middlewares/auth.middleware');
const { uploadRateLimiter } = require('../middlewares/rateLimiter');
const { requireRole } = require('../middlewares/role.middleware');
const fs = require('fs');
const multer = require('multer');
const path = require('path');
const { v4: uuidv4 } = require('uuid');

const uploadDir = path.join(process.cwd(), 'uploads');
fs.mkdirSync(uploadDir, { recursive: true });

// Multer config for driver documents
const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, uploadDir),
  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname);
    const prefix = file.fieldname === 'licenseImage' ? 'license' : 'car';
    cb(null, `${prefix}_${uuidv4()}${ext}`);
  },
});

const upload = multer({
  storage,
  limits: { fileSize: 10 * 1024 * 1024 }, // 10MB
  fileFilter: (req, file, cb) => {
    const allowedTypes = /jpeg|jpg|png|webp|pdf/;
    const extname = allowedTypes.test(path.extname(file.originalname).toLowerCase());
    if (extname) return cb(null, true);
    cb(new Error('Only image files or PDFs are allowed for documents'));
  },
});

// All routes require authentication
router.use(authenticate);

// POST /api/drivers/register-profile
router.post(
  '/register-profile',
  uploadRateLimiter,
  upload.fields([
    { name: 'licenseImage', maxCount: 1 },
    { name: 'carImage', maxCount: 1 },
  ]),
  driverController.registerProfile
);

// PUT /api/drivers/update-profile
router.put(
  '/update-profile',
  uploadRateLimiter,
  upload.fields([
    { name: 'licenseImage', maxCount: 1 },
    { name: 'carImage', maxCount: 1 },
  ]),
  driverController.updateProfile
);

// PATCH /api/drivers/toggle-online
router.patch('/toggle-online', requireRole('driver'), driverController.toggleOnline);

// PATCH /api/drivers/location
router.patch('/location', requireRole('driver'), driverController.updateLocation);

// GET /api/drivers/history
router.get('/history', requireRole('driver'), driverController.getDriverHistory);
router.get('/stats', requireRole('driver'), driverController.getDriverStats);

// GET /api/drivers/me
router.get('/me', driverController.getMyProfile);

// Admin routes
// PATCH /api/drivers/:id/approve
router.patch('/:id/approve', requireRole('admin', 'moderator'), driverController.approveDriver);

// PATCH /api/drivers/:id/reject
router.patch('/:id/reject', requireRole('admin', 'moderator'), driverController.rejectDriver);

// GET /api/drivers
router.get('/', requireRole('admin', 'moderator'), driverController.getAllDrivers);

module.exports = router;

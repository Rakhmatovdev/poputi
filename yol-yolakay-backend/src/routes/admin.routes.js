'use strict';

const express = require('express');
const router = express.Router();
const adminController = require('../controllers/admin.controller');
const { getPilotMetrics } = require('../controllers/pilotMetrics.controller');
const authenticate = require('../middlewares/auth.middleware');
const { requireRole } = require('../middlewares/role.middleware');

// All admin routes require authentication and admin/moderator role
router.use(authenticate);
router.use(requireRole('admin', 'moderator'));

// GET /api/admin/stats/dashboard
router.get('/stats/dashboard', adminController.getDashboardStats);
router.get('/stats/pilot', getPilotMetrics);

// GET /api/admin/users/online
router.get('/users/online', adminController.getOnlineUsers);

// GET /api/admin/users - (using user controller)
const userController = require('../controllers/user.controller');
router.get('/users', userController.getAllUsers);

// GET /api/admin/search
router.get('/search', adminController.globalSearch);

// GET /api/admin/roles
router.get('/roles', adminController.getRoles);

// GET /api/admin/rides
router.get('/rides', adminController.getRides);

// GET /api/admin/audit-logs
router.get('/audit-logs', requireRole('admin'), adminController.getAuditLogs);

// POST /api/admin/roles (admin only)
router.post('/roles', requireRole('admin'), adminController.createRole);

// PUT /api/admin/roles/:id (admin only)
router.put('/roles/:id', requireRole('admin'), adminController.updateRole);

// DELETE /api/admin/roles/:id (admin only)
router.delete('/roles/:id', requireRole('admin'), adminController.deleteRole);

// POST /api/admin/notifications/bulk
router.post('/notifications/bulk', adminController.sendBulkNotification);

const support = require('../controllers/rideSupport.controller');
router.get('/sos', support.listSos);
router.patch('/sos/:id/review', support.reviewSos);

module.exports = router;

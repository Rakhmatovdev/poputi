'use strict';

const express = require('express');
const router = express.Router();
const rideController = require('../controllers/ride.controller');
const support = require('../controllers/rideSupport.controller');
const authenticate = require('../middlewares/auth.middleware');
const { requirePermissionOrRole, requireRole } = require('../middlewares/role.middleware');

// Public read-only live trip tracking (no auth required)
router.get('/public/track/:token', rideController.getPublicTrackByToken);

// All other routes require authentication
router.use(authenticate);

// GET /api/rides/active (must be before /:id)
router.get('/active', rideController.getActiveRide);

// GET /api/rides/history
router.get('/history', rideController.getRideHistory);

// GET /api/rides/active-list
router.get('/active-list', requireRole('driver', 'admin', 'moderator'), rideController.getActiveRides);

// GET /api/rides/search
router.get('/search', rideController.searchRides);

// POST /api/rides
router.post('/', rideController.createRide);

// GET /api/rides/:id
router.get('/:id', rideController.getRideById);

// PATCH /api/rides/:id/status
router.patch('/:id/status', requirePermissionOrRole('rides:edit', 'admin', 'moderator'), rideController.updateRideStatus);

// PATCH /api/rides/:id/cancel
router.patch('/:id/cancel', rideController.cancelRide);

// POST /api/rides/:id/review
router.post('/:id/review', rideController.reviewRide);

// PATCH /api/rides/:id/start
router.patch('/:id/start', requireRole('driver'), rideController.startRide);

// PATCH /api/rides/:id/complete
router.patch('/:id/complete', rideController.completeRide);
router.patch('/:id/cash-payment', support.confirmCash);
router.get('/:id/sos', support.getSos);
router.post('/:id/sos', support.submitSos);

// GET /api/rides/:id/status - lightweight status poll
router.get('/:id/status', rideController.getRideStatus);

module.exports = router;


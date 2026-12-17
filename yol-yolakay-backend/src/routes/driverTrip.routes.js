'use strict';

const express = require('express');
const authenticate = require('../middlewares/auth.middleware');
const { requireRole } = require('../middlewares/role.middleware');
const driverTripController = require('../controllers/driverTrip.controller');

const router = express.Router();

router.use(authenticate);

// Passenger-accessible scheduled trips browse & booking
router.get('/public', driverTripController.getPublicTrips);
router.post('/:id/book', driverTripController.bookPublicTrip);

// Driver-only trip management
router.use(requireRole('driver'));

router.post('/', driverTripController.createTrip);
router.get('/my', driverTripController.getMyTrips);
router.get('/:id/matches', driverTripController.getMatchingRides);
router.get('/:id/bookings', driverTripController.getTripBookings);
router.patch('/:id/complete', driverTripController.completeTrip);
router.patch('/:id/cancel', driverTripController.cancelTrip);

module.exports = router;
'use strict';

const express = require('express');
const authenticate = require('../middlewares/auth.middleware');
const { requireRole } = require('../middlewares/role.middleware');
const driverTripController = require('../controllers/driverTrip.controller');

const router = express.Router();

router.use(authenticate);
router.use(requireRole('driver'));

router.post('/', driverTripController.createTrip);
router.get('/my', driverTripController.getMyTrips);
router.get('/:id/matches', driverTripController.getMatchingRides);
router.patch('/:id/cancel', driverTripController.cancelTrip);

module.exports = router;
'use strict';

const express = require('express');
const router = express.Router();
const offerController = require('../controllers/offer.controller');
const authenticate = require('../middlewares/auth.middleware');

// All routes require authentication
router.use(authenticate);

// POST /api/offers
router.post('/', offerController.createOffer);

// GET /api/offers/ride/:rideId
router.get('/ride/:rideId', offerController.getOffersByRide);

// GET /api/offers/my
router.get('/my', offerController.getMyOffers);

// PATCH /api/offers/:id/accept
router.patch('/:id/accept', offerController.acceptOffer);

// PATCH /api/offers/:id/cancel
router.patch('/:id/cancel', offerController.cancelOffer);

// PATCH /api/offers/:id/reject
router.patch('/:id/reject', offerController.rejectOffer);

// PATCH /api/offers/:id/counter
router.patch('/:id/counter', offerController.counterOffer);

// PATCH /api/offers/:id/counter/respond
router.patch('/:id/counter/respond', offerController.respondCounterOffer);

module.exports = router;

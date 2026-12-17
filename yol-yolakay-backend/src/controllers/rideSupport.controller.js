'use strict';

const Joi = require('joi');
const mongoose = require('mongoose');
const Ride = require('../models/Ride');
const Offer = require('../models/Offer');
const User = require('../models/User');
const SosRequest = require('../models/SosRequest');
const { fail } = require('../services/rideLifecycle');
const { success, error } = require('../utils/apiResponse');
const { writeAuditLog } = require('../utils/auditLog');

async function confirmCash(req, res, next) {
  try {
    const { payment, passenger } = await mongoose.connection.transaction(async (session) => {
      const ride = await Ride.findById(req.params.id).session(session).populate('acceptedOffer');
      if (!ride) fail(404, 'Ride not found');
      const offer = ride.acceptedOffer;
      if (!offer || String(offer.driver) !== String(req.user._id)) {
        fail(403, 'Only the assigned driver can confirm cash payment');
      }
      if (ride.status !== 'completed') fail(409, 'Complete the ride before confirming payment');
      if (ride.cashPayment) return { payment: ride.cashPayment };

      ride.cashPayment = { amount: offer.offeredPrice, receivedAt: new Date(), receivedBy: req.user._id };
      await ride.save({ session });
      await writeAuditLog(req, {
        action: 'ride.cash_received', entityType: 'ride', entityId: ride._id,
        metadata: { amount: ride.cashPayment.amount, receivedAt: ride.cashPayment.receivedAt },
      }, session);
      return { payment: ride.cashPayment, passenger: ride.passenger };
    });
    if (passenger) {
      req.app.get('io')?.to(String(passenger)).emit('ride:payment_updated', { rideId: req.params.id });
    }
    return success(res, { payment });
  } catch (err) {
    next(err);
  }
}

async function getSos(req, res, next) {
  try {
    const request = await SosRequest.findOne({ ride: req.params.id, requester: req.user._id })
      .sort({ createdAt: -1 });
    return success(res, { request });
  } catch (err) {
    next(err);
  }
}

const sosSchema = Joi.object({
  location: Joi.object({
    lat: Joi.number().min(-90).max(90).required(),
    lng: Joi.number().min(-180).max(180).required(),
  }),
});

async function submitSos(req, res, next) {
  const { error: invalid, value } = sosSchema.validate(req.body || {});
  if (invalid) return error(res, 'Invalid SOS location', 400);
  try {
    const ride = await Ride.findById(req.params.id);
    if (!ride) return error(res, 'Ride not found', 404);
    const isPassenger = String(ride.passenger) === String(req.user._id);
    const isDriver = ride.acceptedOffer && await Offer.exists({ _id: ride.acceptedOffer, driver: req.user._id });
    if (!isPassenger && !isDriver) return error(res, 'Access denied', 403);
    const filter = { ride: ride._id, requester: req.user._id, reviewedAt: null };
    const existing = await SosRequest.findOne(filter);
    if (existing) return success(res, { request: existing });
    if (!['accepted', 'in_progress'].includes(ride.status)) {
      return error(res, 'SOS is available during an active ride', 409);
    }
    const request = await SosRequest.findOneAndUpdate(
      filter,
      { $setOnInsert: { location: value.location, createdAt: new Date() } },
      { upsert: true, new: true }
    ).catch((err) => {
      if (err.code === 11000) return SosRequest.findOne({ ride: ride._id, requester: req.user._id }).sort({ createdAt: -1 });
      throw err;
    });
    const requesterUser = await User.findById(req.user._id).select('emergencyContacts autoShareSos').lean();
    return success(res, {
      request,
      emergencyContacts: requesterUser?.emergencyContacts || [],
      autoShareSos: requesterUser?.autoShareSos ?? true,
      shareToken: ride.shareToken || null,
    });
  } catch (err) {
    next(err);
  }
}

async function listSos(req, res, next) {
  try {
    const requests = await SosRequest.find().sort({ reviewedAt: 1, createdAt: -1 }).limit(100)
      .populate('ride', 'startPoint.address endPoint.address status')
      .populate('requester', 'firstName lastName phoneNumber');
    return success(res, { requests });
  } catch (err) {
    next(err);
  }
}

async function reviewSos(req, res, next) {
  try {
    const request = await SosRequest.findOneAndUpdate(
      { _id: req.params.id, reviewedAt: null },
      { reviewedAt: new Date(), reviewedBy: req.user._id },
      { new: true }
    ) || await SosRequest.findById(req.params.id);
    if (!request) return error(res, 'SOS request not found', 404);
    req.app.get('io')?.to(String(request.requester)).emit('ride:sos_updated', { rideId: request.ride });
    return success(res, { request });
  } catch (err) {
    next(err);
  }
}

module.exports = { confirmCash, getSos, submitSos, listSos, reviewSos };

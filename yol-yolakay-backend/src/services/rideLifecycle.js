'use strict';

const mongoose = require('mongoose');
const Ride = require('../models/Ride');
const Offer = require('../models/Offer');
const DriverTrip = require('../models/DriverTrip');
const DriverProfile = require('../models/DriverProfile');
const { notify } = require('./notificationService');
const logger = require('../utils/logger');

const OPEN = ['pending', 'offered'];
const ACTIVE = [...OPEN, 'accepted', 'in_progress'];

function fail(status, message) {
  throw Object.assign(new Error(message), { status });
}

async function acceptOffer(offerId, userId, io) {
  const result = await mongoose.connection.transaction(async (session) => {
    const offer = await Offer.findById(offerId).session(session).populate('ride')
      .populate('driver', 'firstName lastName phoneNumber preferredLanguage isActive');
    if (!offer?.ride) fail(404, 'Offer not found');
    const ride = offer.ride;
    if (String(ride.passenger) !== String(userId)) fail(403, 'Only the ride passenger can accept offers');
    if (offer.status === 'accepted' && String(ride.acceptedOffer) === String(offer._id)) {
      return { offer, ride, changed: false };
    }
    if (offer.status !== 'pending' || !OPEN.includes(ride.status) || !offer.driver?.isActive) {
      fail(409, 'This offer is no longer available');
    }

    ride.status = 'accepted';
    ride.acceptedOffer = offer._id;
    ride.acceptedAt = new Date();
    ride.cashPayment = null;
    await ride.save({ session });
    if (offer.driverTrip) {
      const trip = await DriverTrip.findOne({
        _id: offer.driverTrip,
        driver: offer.driver._id,
        status: 'scheduled',
        departureTime: { $gte: new Date(Date.now() - 300000) },
        availableSeats: { $gte: ride.passengerCount },
      }).session(session);
      if (!trip) fail(409, 'Driver trip no longer has enough available seats');
      const availableSeats = trip.availableSeats - ride.passengerCount;
      await DriverTrip.updateOne({ _id: trip._id }, {
        availableSeats, status: availableSeats === 0 ? 'full' : 'scheduled',
      }, { session });
    }

    offer.status = 'accepted';
    await offer.save({ session });
    await Offer.updateMany({ ride: ride._id, status: 'pending' }, { status: 'rejected' }, { session });
    return { offer, ride, changed: true };
  });

  const { ride, offer, changed } = result;
  if (changed) {
    io?.to(String(offer.driver._id)).emit('offer:accepted', { offerId: offer._id, rideId: ride._id, ride });
    io?.to(`ride_${ride._id}`).emit('ride:closed', {
      rideId: ride._id, reason: 'offer_accepted', acceptedOfferId: offer._id,
    });
    await notify(io, {
      recipient: offer.driver._id,
      type: 'offer_accepted',
      title: 'Taklif qabul qilindi!',
      body: 'Yo‘lovchi sizning taklifingizni qabul qildi',
      data: { rideId: ride._id, offerId: offer._id },
    }).catch(() => logger.error('Could not save offer acceptance notification'));
  }
  return { ride, offer };
}

async function declineOffer(offerId, userId, byDriver) {
  return mongoose.connection.transaction(async (session) => {
    const offer = await Offer.findById(offerId).session(session).populate('ride');
    if (!offer?.ride) fail(404, 'Offer not found');
    const owner = byDriver ? offer.driver : offer.ride.passenger;
    if (String(owner) !== String(userId)) fail(403, 'Access denied');
    if (offer.status !== 'pending') fail(400, `Offer is already ${offer.status}`);

    offer.status = 'rejected';
    await offer.save({ session });
    const ride = offer.ride;
    if (ride.status === 'offered') {
      const pending = await Offer.exists({ ride: ride._id, status: 'pending' }).session(session);
      // Serialize against offer creation and withdrawals even if the status stays offered.
      const status = pending ? 'offered' : 'pending';
      await Ride.updateOne({ _id: ride._id }, { status, $inc: { __v: 1 } }, { session });
      ride.status = status;
    }
    return offer;
  });
}

async function changeRideStatus({ rideId, status, actor, reason, admin = false, io }) {
  const result = await mongoose.connection.transaction(async (session) => {
    const ride = await Ride.findById(rideId).session(session);
    if (!ride) fail(404, 'Ride not found');
    const offer = ride.acceptedOffer && await Offer.findById(ride.acceptedOffer).session(session);
    const previousStatus = ride.status;
    if (!admin) {
      const owner = status === 'cancelled' ? ride.passenger : offer?.driver;
      if (String(owner) !== String(actor._id)) fail(403, 'Access denied');
    }
    if (status === previousStatus) return { ride, previousStatus };

    if (status === 'cancelled' && ACTIVE.includes(previousStatus)) {
      if (previousStatus === 'accepted' && offer?.driverTrip) {
        const trip = await DriverTrip.findOne({
          _id: offer.driverTrip, status: { $in: ['scheduled', 'full'] },
        }).session(session);
        if (trip) {
          trip.availableSeats += ride.passengerCount;
          trip.status = 'scheduled';
          await trip.save({ session });
        }
      }
      ride.cancelledBy = admin ? 'admin' : 'passenger';
      ride.cancellationReason = reason || null;
      await Offer.updateMany({ ride: ride._id, status: 'pending' }, { status: 'rejected' }, { session });
    } else if (status === 'in_progress' && previousStatus === 'accepted' && offer?.status === 'accepted') {
      // An accepted ride can be started by its assigned driver.
    } else if (status === 'completed' && ['accepted', 'in_progress'].includes(previousStatus) && offer?.status === 'accepted') {
      await DriverProfile.updateOne({ user: offer.driver }, { $inc: { totalRides: 1 } }, { session });
    } else {
      fail(400, `Cannot change ride status from ${previousStatus} to ${status}`);
    }

    ride.status = status;
    await ride.save({ session });
    return { ride, previousStatus };
  });

  if (result.previousStatus !== status && io) {
    const { ride } = result;
    const room = io.to(`ride_${ride._id}`);
    const update = { rideId: ride._id, status };
    room.emit('ride:status', update);
    room.emit('ride:status_updated', update);
    if (status === 'cancelled') room.emit('ride:closed', { rideId: ride._id, reason: 'cancelled' });
    if (status === 'completed') io.to(String(ride.passenger)).emit('ride:completed', { rideId: ride._id });
  }
  return result;
}

module.exports = { OPEN, ACTIVE, fail, acceptOffer, declineOffer, changeRideStatus };

'use strict';

const DriverTrip = require('../models/DriverTrip');
const DriverProfile = require('../models/DriverProfile');
const mongoose = require('mongoose');
const { fail } = require('../services/rideLifecycle');
const Ride = require('../models/Ride');
const Offer = require('../models/Offer');
const { success, error } = require('../utils/apiResponse');

function normalizeCity(value) {
  return String(value || '').trim();
}

function escapeRegex(value) {
  return value.replace(/[-/\\^$*+?.()|[\]{}]/g, '\\$&');
}

async function createTrip(req, res, next) {
  try {
    const {
      originCity,
      destinationCity,
      departureTime,
      availableSeats,
      pricePerSeat,
      exactAddressAvailable = false,
      notes,
    } = req.body;

    const profile = await DriverProfile.findOne({ user: req.user._id });
    if (!profile || !profile.isApproved) {
      return error(res, 'Approved driver profile is required', 403);
    }

    const origin = normalizeCity(originCity);
    const destination = normalizeCity(destinationCity);
    const departure = new Date(departureTime);
    const seats = Number(availableSeats);
    const price = Number(pricePerSeat);

    if (!origin || !destination || origin.toLowerCase() === destination.toLowerCase()) {
      return error(res, 'Origin and destination cities must be different', 400);
    }

    if (Number.isNaN(departure.getTime()) || departure.getTime() < Date.now() - 300000) {
      return error(res, 'Departure time must be in the future', 400);
    }

    if (!Number.isInteger(seats) || seats < 1 || seats > profile.totalSeats) {
      return error(res, 'Available seats exceed the car capacity', 400);
    }

    if (!Number.isFinite(price) || price < 1000) {
      return error(res, 'Price per seat must be at least 1000', 400);
    }

    const trip = await DriverTrip.create({
      driver: req.user._id,
      originCity: origin,
      destinationCity: destination,
      departureTime: departure,
      availableSeats: seats,
      pricePerSeat: price,
      exactAddressAvailable: Boolean(exactAddressAvailable),
      notes,
    });

    return success(res, { trip }, 'Driver trip created successfully', 201);
  } catch (err) {
    next(err);
  }
}

async function getMyTrips(req, res, next) {
  try {
    const includePast = req.query.includePast === 'true';
    const query = { driver: req.user._id };

    if (!includePast) {
      query.status = { $in: ['scheduled', 'full'] };
      query.departureTime = { $gte: new Date(Date.now() - 300000) };
    }

    const trips = await DriverTrip.find(query).sort({ departureTime: 1 });
    return success(res, { trips }, 'Driver trips retrieved successfully');
  } catch (err) {
    next(err);
  }
}

async function getMatchingRides(req, res, next) {
  try {
    const trip = await DriverTrip.findOne({
      _id: req.params.id,
      driver: req.user._id,
    });

    if (!trip) {
      return error(res, 'Driver trip not found', 404);
    }

    if (trip.status !== 'scheduled') {
      return error(res, 'Only scheduled trips can be matched', 400);
    }

    const originPattern = new RegExp(escapeRegex(trip.originCity), 'i');
    const destinationPattern = new RegExp(escapeRegex(trip.destinationCity), 'i');

    const offeredRideIds = await Offer.find({ driver: req.user._id }).distinct('ride');

    const rides = await Ride.find({
      _id: { $nin: offeredRideIds },
      status: { $in: ['pending', 'offered'] },
      passengerCount: { $lte: trip.availableSeats },
      dropoffType: trip.exactAddressAvailable
        ? { $in: ['city_center', 'exact_address'] }
        : { $ne: 'exact_address' },
      $and: [
        {
          $or: [
            { originCity: trip.originCity },
            { 'startPoint.address': originPattern },
          ],
        },
        {
          $or: [
            { destinationCity: trip.destinationCity },
            { 'endPoint.address': destinationPattern },
          ],
        },
      ],
    })
      .populate('passenger', 'firstName lastName phoneNumber avatar')
      .sort({ proposedPrice: -1, createdAt: 1 })
      .limit(50);

    return success(res, { trip, rides }, 'Matching rides retrieved successfully');
  } catch (err) {
    next(err);
  }
}

async function cancelTrip(req, res, next) {
  try {
    const trip = await mongoose.connection.transaction(async (session) => {
      const currentTrip = await DriverTrip.findOne({ _id: req.params.id, driver: req.user._id }).session(session);
      if (!currentTrip) fail(404, 'Driver trip not found');
      if (currentTrip.status !== 'scheduled') fail(400, 'Only scheduled trips can be cancelled');
      const assignments = await Offer.find({ driverTrip: currentTrip._id, status: 'accepted' })
        .distinct('_id').session(session);
      if (await Ride.exists({
        acceptedOffer: { $in: assignments }, status: { $in: ['accepted', 'in_progress'] },
      }).session(session)) {
        fail(409, 'Cancel or complete assigned rides before cancelling the trip');
      }
      currentTrip.status = 'cancelled';
      return currentTrip.save({ session });
    });

    return success(res, { trip }, 'Driver trip cancelled successfully');
  } catch (err) {
    next(err);
  }
}

module.exports = {
  createTrip,
  getMyTrips,
  getMatchingRides,
  cancelTrip,
};

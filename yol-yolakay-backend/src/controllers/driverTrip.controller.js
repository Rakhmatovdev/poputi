'use strict';

const crypto = require('crypto');
const DriverTrip = require('../models/DriverTrip');
const DriverProfile = require('../models/DriverProfile');
const mongoose = require('mongoose');
const { fail } = require('../services/rideLifecycle');
const { legacyCityFilter, toRidePreview } = require('../services/ridePreview');
const Ride = require('../models/Ride');
const Offer = require('../models/Offer');
const User = require('../models/User');
const notificationService = require('../services/notificationService');
const logger = require('../utils/logger');
const { success, error } = require('../utils/apiResponse');

function normalizeCity(value) {
  return String(value || '').trim();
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
      amenities = {},
      recurrence,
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

    const daysOfWeek = Array.isArray(recurrence?.daysOfWeek)
      ? [...new Set(recurrence.daysOfWeek.map(Number).filter((d) => Number.isInteger(d) && d >= 0 && d <= 6))]
      : [];
    const recurrenceEnabled = Boolean(recurrence?.enabled) && daysOfWeek.length > 0;
    const seriesId = recurrenceEnabled ? crypto.randomBytes(6).toString('hex') : null;

    const trip = await DriverTrip.create({
      driver: req.user._id,
      originCity: origin,
      destinationCity: destination,
      departureTime: departure,
      availableSeats: seats,
      pricePerSeat: price,
      exactAddressAvailable: Boolean(exactAddressAvailable),
      notes,
      amenities: {
        ac: Boolean(amenities?.ac),
        luggage: Boolean(amenities?.luggage),
        femaleOnly: Boolean(amenities?.femaleOnly),
        nonSmoking: Boolean(amenities?.nonSmoking),
      },
      recurrence: {
        enabled: recurrenceEnabled,
        daysOfWeek,
        seriesId,
      },
    });

    const createdTrips = [trip];
    if (recurrenceEnabled) {
      const upcomingDates = [];
      for (let offset = 1; offset <= 14 && upcomingDates.length < 3; offset += 1) {
        const candidate = new Date(departure);
        candidate.setDate(candidate.getDate() + offset);
        if (daysOfWeek.includes(candidate.getDay())) {
          upcomingDates.push(candidate);
        }
      }
      if (upcomingDates.length > 0) {
        const extra = await DriverTrip.insertMany(
          upcomingDates.map((dt) => ({
            driver: req.user._id,
            originCity: origin,
            destinationCity: destination,
            departureTime: dt,
            availableSeats: seats,
            pricePerSeat: price,
            exactAddressAvailable: Boolean(exactAddressAvailable),
            notes,
            amenities: trip.amenities,
            recurrence: { enabled: true, daysOfWeek, seriesId },
          }))
        );
        createdTrips.push(...extra);
      }
    }

    return success(res, { trip, createdCount: createdTrips.length }, 'Driver trip created successfully', 201);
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

    const offeredRideIds = await Offer.find({ driver: req.user._id }).distinct('ride');

    const origin = [{ originCity: trip.originCity }];
    const destination = [{ destinationCity: trip.destinationCity }];
    const legacyOrigin = legacyCityFilter('originCity', 'startPoint.address', trip.originCity);
    const legacyDestination = legacyCityFilter('destinationCity', 'endPoint.address', trip.destinationCity);
    if (legacyOrigin) origin.push(legacyOrigin);
    if (legacyDestination) destination.push(legacyDestination);

    const rides = await Ride.find({
      _id: { $nin: offeredRideIds },
      status: { $in: ['pending', 'offered'] },
      passengerCount: { $lte: trip.availableSeats },
      dropoffType: trip.exactAddressAvailable
        ? { $in: ['city_center', 'exact_address'] }
        : { $ne: 'exact_address' },
      $and: [{ $or: origin }, { $or: destination }],
    })
      .sort({ proposedPrice: -1, createdAt: 1 })
      .limit(50);

    return success(res, { trip, rides: rides.map(toRidePreview) }, 'Matching rides retrieved successfully');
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

const CITY_COORDS = {
  Toshkent: [69.240562, 41.311081],
  Samarqand: [66.959722, 39.654167],
  Buxoro: [64.428611, 39.774722],
  Andijon: [72.34424, 40.78206],
  "Farg'ona": [71.786389, 40.386389],
  Namangan: [71.668333, 41.001111],
  Qashqadaryo: [65.789056, 38.860556],
  Surxondaryo: [67.278333, 37.224167],
  Jizzax: [67.842222, 40.115833],
  Sirdaryo: [68.781077, 40.491509],
  Navoiy: [65.379167, 40.084444],
  Xorazm: [60.633333, 41.55],
  "Qoraqalpog'iston": [59.610278, 42.453056],
};

/**
 * GET /api/driver-trips/public
 * Browse scheduled intercity driver trips with available seats (BlaBlaCar-style)
 */
async function getPublicTrips(req, res, next) {
  try {
    const { originCity, destinationCity, date, maxPrice, minSeats, femaleOnly } = req.query;
    const currentUser = await User.findById(req.user._id).select('blockedUsers').lean();
    const blockedByUser = currentUser?.blockedUsers || [];
    const blockedCurrentUsers = await User.find({ blockedUsers: req.user._id }).distinct('_id');
    const excludedDrivers = [...blockedByUser, ...blockedCurrentUsers];

    const query = {
      status: 'scheduled',
      availableSeats: { $gte: Math.max(1, parseInt(minSeats, 10) || 1) },
      departureTime: { $gte: new Date(Date.now() - 15 * 60 * 1000) },
    };
    if (excludedDrivers.length > 0) {
      query.driver = { $nin: excludedDrivers };
    }
    if (femaleOnly === 'true') {
      query['amenities.femaleOnly'] = true;
    }

    if (originCity) query.originCity = String(originCity).trim();
    if (destinationCity) query.destinationCity = String(destinationCity).trim();
    if (maxPrice && Number(maxPrice) > 0) {
      query.pricePerSeat = { $lte: Number(maxPrice) };
    }
    if (date) {
      const start = new Date(date);
      if (!Number.isNaN(start.getTime())) {
        const end = new Date(start);
        end.setDate(end.getDate() + 1);
        query.departureTime = { $gte: start, $lt: end };
      }
    }

    const trips = await DriverTrip.find(query)
      .populate('driver', 'firstName lastName phoneNumber avatar isOnline')
      .sort({ departureTime: 1 })
      .limit(50)
      .lean();

    const driverIds = [...new Set(trips.map((t) => t.driver?._id).filter(Boolean))];
    const profiles = await DriverProfile.find({ user: { $in: driverIds } }).lean();
    const profileMap = new Map(profiles.map((p) => [p.user.toString(), p]));

    const enriched = trips.map((trip) => {
      const profile = trip.driver?._id ? profileMap.get(trip.driver._id.toString()) : null;
      return {
        ...trip,
        driverProfile: profile
          ? {
              carBrand: profile.carBrand,
              carColor: profile.carColor,
              carNumber: profile.carNumber,
              carYear: profile.carYear,
              totalSeats: profile.totalSeats,
              rating: profile.rating,
              totalRides: profile.totalRides,
              isApproved: profile.isApproved,
            }
          : null,
      };
    });

    return success(res, { trips: enriched }, 'Public driver trips retrieved successfully');
  } catch (err) {
    next(err);
  }
}

/**
 * POST /api/driver-trips/:id/book
 * Atomically book seats on a scheduled driver trip and create an accepted Ride + Offer
 */
async function bookPublicTrip(req, res, next) {
  try {
    const seats = Math.max(1, parseInt(req.body.seats, 10) || 1);
    const notes = typeof req.body.notes === 'string' ? req.body.notes.trim().slice(0, 500) : undefined;
    const dropoffType = req.body.dropoffType === 'exact_address' ? 'exact_address' : 'city_center';

    const { ride, offer, updatedTrip } = await mongoose.connection.transaction(async (session) => {
      const existingActive = await Ride.findOne({
        passenger: req.user._id,
        status: { $in: ['pending', 'offered', 'accepted', 'in_progress'] },
      }).session(session);
      if (existingActive) {
        fail(409, 'Sizda allaqachon aktiv safar mavjud. Avval uni yakunlang yoki bekor qiling.');
      }

      const updatedTrip = await DriverTrip.findOneAndUpdate(
        {
          _id: req.params.id,
          status: 'scheduled',
          availableSeats: { $gte: seats },
          driver: { $ne: req.user._id },
        },
        { $inc: { availableSeats: -seats } },
        { new: true, session }
      );

      if (!updatedTrip) {
        fail(409, "Bu reysda yetarli bo'sh o'rin qolmagan yoki reys mavjud emas");
      }

      if (updatedTrip.availableSeats === 0) {
        updatedTrip.status = 'full';
        await updatedTrip.save({ session });
      }

      const driverProfile = await DriverProfile.findOne({ user: updatedTrip.driver }).session(session);
      const startCoords = CITY_COORDS[updatedTrip.originCity] || [69.240562, 41.311081];
      const endCoords = CITY_COORDS[updatedTrip.destinationCity] || [66.959722, 39.654167];
      const totalPrice = updatedTrip.pricePerSeat * seats;

      const [ride] = await Ride.create([{
        passenger: req.user._id,
        startPoint: {
          address: req.body.pickupAddress || `${updatedTrip.originCity} markazi`,
          location: { type: 'Point', coordinates: startCoords },
        },
        endPoint: {
          address: req.body.dropoffAddress || `${updatedTrip.destinationCity} markazi`,
          location: { type: 'Point', coordinates: endCoords },
        },
        originCity: updatedTrip.originCity,
        destinationCity: updatedTrip.destinationCity,
        proposedPrice: totalPrice,
        dropoffType,
        passengerCount: seats,
        scheduledAt: updatedTrip.departureTime,
        notes,
        shareToken: crypto.randomBytes(8).toString('hex'),
        status: 'accepted',
        acceptedAt: new Date(),
      }], { session });

      const [offer] = await Offer.create([{
        ride: ride._id,
        driver: updatedTrip.driver,
        driverTrip: updatedTrip._id,
        offeredPrice: totalPrice,
        availableSeats: seats,
        carInfo: {
          brand: driverProfile?.carBrand || 'Avtomobil',
          color: driverProfile?.carColor || '',
          number: driverProfile?.carNumber || '',
          year: driverProfile?.carYear,
          totalSeats: driverProfile?.totalSeats,
          rating: driverProfile?.rating,
        },
        status: 'accepted',
      }], { session });

      ride.acceptedOffer = offer._id;
      await ride.save({ session });

      return { ride, offer, updatedTrip };
    });

    const io = req.app.get('io');
    if (io) {
      io.to(String(updatedTrip.driver)).emit('offer:accepted', {
        rideId: ride._id,
        offerId: offer._id,
        tripId: updatedTrip._id,
        ride,
      });
    }

    await notificationService.notify(io, {
      recipient: updatedTrip.driver,
      type: 'offer_accepted',
      title: 'Yangi yo‘lovchi joy band qildi!',
      body: `${updatedTrip.originCity} → ${updatedTrip.destinationCity} (${seats} ta o'rin)`,
      data: { rideId: ride._id, offerId: offer._id, tripId: updatedTrip._id },
    }).catch(() => logger.error('Could not save trip booking notification'));

    return success(res, { ride, offer, trip: updatedTrip }, 'Joy muvaffaqiyatli band qilindi', 201);
  } catch (err) {
    next(err);
  }
}

/**
 * GET /api/driver-trips/:id/bookings
 * Get accepted bookings / passengers for a driver trip
 */
async function getTripBookings(req, res, next) {
  try {
    const trip = await DriverTrip.findOne({ _id: req.params.id, driver: req.user._id }).lean();
    if (!trip) {
      return error(res, 'Driver trip not found', 404);
    }

    const acceptedOffers = await Offer.find({ driverTrip: trip._id, status: 'accepted' })
      .populate({
        path: 'ride',
        populate: { path: 'passenger', select: 'firstName lastName phoneNumber avatar' },
      })
      .sort({ createdAt: 1 })
      .lean();

    const bookings = acceptedOffers
      .filter((o) => o.ride && o.ride.status !== 'cancelled')
      .map((o) => ({
        offerId: o._id,
        offeredPrice: o.offeredPrice,
        seats: o.availableSeats,
        ride: o.ride,
      }));

    return success(res, { trip, bookings }, 'Trip bookings retrieved successfully');
  } catch (err) {
    next(err);
  }
}

/**
 * PATCH /api/driver-trips/:id/complete
 * Mark a scheduled/full driver trip as completed once active passenger rides are finished
 */
async function completeTrip(req, res, next) {
  try {
    const trip = await DriverTrip.findOne({ _id: req.params.id, driver: req.user._id });
    if (!trip) {
      return error(res, 'Driver trip not found', 404);
    }
    if (!['scheduled', 'full'].includes(trip.status)) {
      return error(res, 'Only active scheduled or full trips can be completed', 400);
    }

    const activeOfferIds = await Offer.find({ driverTrip: trip._id, status: 'accepted' }).distinct('_id');
    const unfinishedRide = await Ride.exists({
      acceptedOffer: { $in: activeOfferIds },
      status: { $in: ['accepted', 'in_progress'] },
    });

    if (unfinishedRide) {
      return error(res, "Reysni yakunlashdan oldin barcha aktiv yo'lovchi safarlarini yakunlang", 409);
    }

    trip.status = 'completed';
    await trip.save();

    return success(res, { trip }, 'Driver trip completed successfully');
  } catch (err) {
    next(err);
  }
}

module.exports = {
  createTrip,
  getMyTrips,
  getMatchingRides,
  cancelTrip,
  getPublicTrips,
  bookPublicTrip,
  getTripBookings,
  completeTrip,
};

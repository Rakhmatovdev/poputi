'use strict';

const Joi = require('joi');
const mongoose = require('mongoose');
const { OPEN, fail, acceptOffer: accept, declineOffer } = require('../services/rideLifecycle');
const { toRidePreview } = require('../services/ridePreview');
const Offer = require('../models/Offer');
const Ride = require('../models/Ride');
const User = require('../models/User');
const DriverProfile = require('../models/DriverProfile');
const DriverTrip = require('../models/DriverTrip');
const notificationService = require('../services/notificationService');
const { success, error, paginated } = require('../utils/apiResponse');
const logger = require('../utils/logger');

const objectId = Joi.string().pattern(/^[0-9a-fA-F]{24}$/).messages({
  'string.pattern.base': '{{#label}} must be a valid id',
});

const createOfferSchema = Joi.object({
  rideId: objectId.required(),
  offeredPrice: Joi.number().min(1000).required(),
  availableSeats: Joi.number().integer().min(1).max(8),
  message: Joi.string().trim().max(500).allow('', null),
  driverTripId: objectId.allow('', null),
});

/**
 * POST /api/offers
 * Driver creates an offer for a ride
 */
async function createOffer(req, res, next) {
  try {
    const { error: validationError, value } = createOfferSchema.validate(req.body, {
      abortEarly: false,
      stripUnknown: true,
    });
    if (validationError) {
      const messages = validationError.details.map((d) => d.message.replace(/"/g, "'"));
      return error(res, `Validation failed: ${messages.join('; ')}`, 400);
    }

    const { rideId, offeredPrice, availableSeats, message, driverTripId } = value;

    const { offer, ride, driverProfile } = await mongoose.connection.transaction(async (session) => {
      // Must be a driver
      if (req.user.role !== 'driver') {
        fail(403, 'Only drivers can create offers');
      }

      // Check driver profile
      const driverProfile = await DriverProfile.findOne({ user: req.user._id }).session(session);
      if (!driverProfile || !driverProfile.isApproved) {
        fail(403, 'Driver profile not found or not approved');
      }

      // Validate ride exists and is pending/offered
      const ride = await Ride.findById(rideId)
        .session(session)
        .populate('passenger', 'firstName lastName preferredLanguage blockedUsers');
      if (!ride) {
        fail(404, 'Ride not found');
      }

      const driverUser = await User.findById(req.user._id).select('blockedUsers gender').session(session);
      const passengerBlockedDriver = Array.isArray(ride.passenger?.blockedUsers) &&
        ride.passenger.blockedUsers.some((id) => String(id) === String(req.user._id));
      const driverBlockedPassenger = Array.isArray(driverUser?.blockedUsers) &&
        driverUser.blockedUsers.some((id) => String(id) === String(ride.passenger?._id));
      if (passengerBlockedDriver || driverBlockedPassenger) {
        fail(403, "Foydalanuvchi bilan o'zaro cheklov mavjud");
      }

      if (ride.amenities?.femaleOnly && driverUser?.gender === 'male') {
        fail(403, 'Ushbu safar faqat ayol haydovchilar uchun belgilangan');
      }

      if (!OPEN.includes(ride.status)) {
        fail(400, `Cannot offer on a ride with status: ${ride.status}`);
      }

      let driverTrip = null;
      if (driverTripId) {
        driverTrip = await DriverTrip.findOne({
          _id: driverTripId,
          driver: req.user._id,
          status: 'scheduled',
          departureTime: { $gte: new Date(Date.now() - 300000) },
        }).session(session);

        if (!driverTrip) {
          fail(404, 'Scheduled driver trip not found');
        }

        if (
          ride.originCity &&
          ride.destinationCity &&
          (
            ride.originCity !== driverTrip.originCity ||
            ride.destinationCity !== driverTrip.destinationCity
          )
        ) {
          fail(400, 'Ride does not match the selected driver trip');
        }

        if (ride.dropoffType === 'exact_address' && !driverTrip.exactAddressAvailable) {
          fail(400, 'This driver trip does not support exact address drop-off');
        }
      }

      const seatLimit = driverTrip
        ? Math.min(driverProfile.totalSeats, driverTrip.availableSeats)
        : driverProfile.totalSeats;
      const normalizedPrice = Number(offeredPrice);
      const normalizedSeats = Number(availableSeats || seatLimit);

      if (!Number.isFinite(normalizedPrice) || normalizedPrice < 1000) {
        fail(400, 'Offered price must be at least 1000');
      }

      if (
        !Number.isInteger(normalizedSeats) ||
        normalizedSeats < ride.passengerCount ||
        normalizedSeats > seatLimit
      ) {
        fail(400, 'Available seats must cover all passengers and not exceed the car capacity');
      }

      // Check if driver already offered
      const existingOffer = await Offer.findOne({ ride: rideId, driver: req.user._id }).session(session);
      if (existingOffer) {
        fail(409, 'You have already sent an offer for this ride');
      }

      // Create offer
      const [offer] = await Offer.create([{
        ride: rideId,
        driver: req.user._id,
        driverTrip: driverTrip?._id || null,
        offeredPrice: normalizedPrice,
        availableSeats: normalizedSeats,
        carInfo: {
          brand: driverProfile.carBrand,
          color: driverProfile.carColor,
          number: driverProfile.carNumber,
          year: driverProfile.carYear,
          totalSeats: driverProfile.totalSeats,
          rating: driverProfile.rating,
        },
        message,
      }], { session });

      await offer.populate('driver', 'firstName lastName avatar isOnline');

      await Ride.updateOne({ _id: rideId }, {
        $set: { status: 'offered' }, $min: { firstOfferAt: offer.createdAt }, $inc: { __v: 1 },
      }, { session });
      return { offer, ride, driverProfile };
    });

    // Emit offer to passenger via socket
    const io = req.app.get('io');
    if (io) {
      io.to(ride.passenger._id.toString()).emit('offer:new', { offer, rideId });
    }

    // Create notification for passenger
    await notificationService.notify(io, {
      recipient: ride.passenger._id,
      type: 'new_offer',
      title: 'Yangi taklif!',
      body: `${req.user.firstName || 'Haydovchi'} - ${driverProfile.carBrand} ${driverProfile.carNumber} - ${offeredPrice} so'm`,
      data: { rideId, offerId: offer._id },
    }).catch(() => logger.error('Could not save new offer notification'));

    logger.info(`Offer ${offer._id} created by driver ${req.user._id} for ride ${rideId}`);
    return success(res, { offer }, 'Offer created successfully', 201);
  } catch (err) {
    next(err);
  }
}

/**
 * GET /api/offers/ride/:rideId
 * Get all offers for a ride (populated with driver info)
 */
async function getOffersByRide(req, res, next) {
  try {
    const ride = await Ride.findById(req.params.rideId).select('passenger acceptedOffer').lean();
    if (!ride) {
      return error(res, 'Ride not found', 404);
    }

    // Only passenger or admin can see offers
    const isOwner = ride.passenger.toString() === req.user._id.toString();
    const isAdmin = ['admin', 'moderator'].includes(req.user.role);

    if (!isOwner && !isAdmin) {
      return error(res, 'Access denied', 403);
    }

    const offers = await Offer.find({ ride: req.params.rideId })
      .populate('driver', 'firstName lastName phoneNumber avatar isOnline')
      .sort({ offeredPrice: 1, createdAt: 1 })
      .lean();

    const visibleOffers = offers.map((offer) => {
      if (isAdmin || String(ride.acceptedOffer) === String(offer._id)) return offer;
      if (!offer.driver) return offer;
      const { phoneNumber: _hidden, ...driverPublic } = offer.driver;
      return { ...offer, driver: driverPublic };
    });
    return success(res, { offers: visibleOffers }, 'Offers retrieved successfully');
  } catch (err) {
    next(err);
  }
}

/**
 * GET /api/offers/my
 * Get offers created by current driver
 */
async function getMyOffers(req, res, next) {
  try {
    const page = Math.max(1, parseInt(req.query.page) || 1);
    const limit = Math.min(50, Math.max(1, parseInt(req.query.limit) || 20));
    const skip = (page - 1) * limit;

    const query = { driver: req.user._id };

    const [offers, total] = await Promise.all([
      Offer.find(query)
        .populate({
          path: 'ride',
          populate: { path: 'passenger', select: 'firstName lastName phoneNumber avatar' },
        })
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .lean(),
      Offer.countDocuments(query),
    ]);

    const visibleOffers = offers.map((offer) => {
      const ride = offer.ride;
      if (!ride || String(ride.acceptedOffer) === String(offer._id)) return offer;
      return { ...offer, ride: toRidePreview(ride) };
    });
    return paginated(res, visibleOffers, total, page, limit, 'Driver offers retrieved');
  } catch (err) {
    next(err);
  }
}

/**
 * PATCH /api/offers/:id/cancel
 * Driver cancels a pending offer
 */
async function cancelOffer(req, res, next) {
  try {
    const offer = await declineOffer(req.params.id, req.user._id, true);
    req.app.get('io')?.to(String(offer.ride.passenger)).emit('offer:cancelled', {
      offerId: offer._id, rideId: offer.ride._id,
    });
    return success(res, { offer }, 'Offer cancelled successfully');
  } catch (err) {
    next(err);
  }
}

async function acceptOffer(req, res, next) {
  try {
    const result = await accept(req.params.id, req.user._id, req.app.get('io'));
    return success(res, result, 'Offer accepted successfully');
  } catch (err) {
    next(err);
  }
}

async function rejectOffer(req, res, next) {
  try {
    const offer = await declineOffer(req.params.id, req.user._id, false);
    req.app.get('io')?.to(String(offer.driver)).emit('offer:rejected', {
      offerId: offer._id, rideId: offer.ride._id,
    });
    return success(res, { offer }, 'Offer rejected');
  } catch (err) {
    next(err);
  }
}

const counterOfferSchema = Joi.object({
  offeredPrice: Joi.number().min(1000).required(),
  message: Joi.string().trim().max(300).allow('', null),
});

async function counterOffer(req, res, next) {
  try {
    const { error: validationError, value } = counterOfferSchema.validate(req.body, {
      abortEarly: false,
      stripUnknown: true,
    });
    if (validationError) {
      return error(res, validationError.details.map((d) => d.message).join('; '), 400);
    }

    const offer = await Offer.findById(req.params.id).populate('ride', 'passenger status');
    if (!offer?.ride) return error(res, 'Offer not found', 404);
    if (String(offer.ride.passenger) !== String(req.user._id)) {
      return error(res, 'Only passenger can propose a counter-offer', 403);
    }
    if (offer.status !== 'pending' || !OPEN.includes(offer.ride.status)) {
      return error(res, 'Counter-offer is only available on pending offers', 409);
    }

    offer.counterOffer = {
      price: Number(value.offeredPrice),
      message: value.message || '',
      proposedBy: 'passenger',
      proposedAt: new Date(),
      status: 'pending',
    };
    await offer.save();

    const io = req.app.get('io');
    io?.to(String(offer.driver)).emit('offer:countered', {
      offerId: offer._id,
      rideId: offer.ride._id,
      counterOffer: offer.counterOffer,
    });

    await notificationService.notify(io, {
      recipient: offer.driver,
      type: 'new_offer',
      title: 'Qarshi narx taklifi',
      body: `Yo‘lovchi ${Number(value.offeredPrice).toLocaleString()} so‘m taklif qildi`,
      data: { rideId: offer.ride._id, offerId: offer._id },
    }).catch(() => logger.error('Could not save counter-offer notification'));

    return success(res, { offer }, 'Counter-offer sent successfully');
  } catch (err) {
    next(err);
  }
}

async function respondCounterOffer(req, res, next) {
  try {
    const action = req.body?.action;
    if (!['accept', 'reject'].includes(action)) {
      return error(res, "Action must be 'accept' or 'reject'", 400);
    }

    const offer = await Offer.findById(req.params.id).populate('ride', 'passenger status');
    if (!offer?.ride) return error(res, 'Offer not found', 404);
    if (String(offer.driver) !== String(req.user._id)) {
      return error(res, 'Only the offer driver can respond to this counter-offer', 403);
    }
    if (offer.status !== 'pending' || !offer.counterOffer || offer.counterOffer.status !== 'pending') {
      return error(res, 'No active counter-offer found', 409);
    }

    if (action === 'accept') {
      offer.offeredPrice = offer.counterOffer.price;
      offer.counterOffer.status = 'accepted';
    } else {
      offer.counterOffer.status = 'rejected';
    }
    await offer.save();

    const io = req.app.get('io');
    io?.to(String(offer.ride.passenger)).emit('offer:counter_responded', {
      offerId: offer._id,
      rideId: offer.ride._id,
      action,
      offeredPrice: offer.offeredPrice,
      counterOffer: offer.counterOffer,
    });

    await notificationService.notify(io, {
      recipient: offer.ride.passenger,
      type: action === 'accept' ? 'offer_accepted' : 'system',
      title: action === 'accept' ? 'Qarshi narx qabul qilindi!' : 'Qarshi narx rad etildi',
      body:
        action === 'accept'
          ? `Haydovchi ${offer.offeredPrice.toLocaleString()} so‘mga rozi bo‘ldi`
          : 'Haydovchi qarshi narx taklifini rad etdi',
      data: { rideId: offer.ride._id, offerId: offer._id },
    }).catch(() => logger.error('Could not save counter-offer response notification'));

    return success(res, { offer }, 'Counter-offer updated');
  } catch (err) {
    next(err);
  }
}

module.exports = {
  createOffer,
  getOffersByRide,
  getMyOffers,
  cancelOffer,
  acceptOffer,
  rejectOffer,
  counterOffer,
  respondCounterOffer,
};

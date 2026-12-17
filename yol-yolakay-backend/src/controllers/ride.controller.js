'use strict';

const crypto = require('crypto');
const Joi = require('joi');
const Ride = require('../models/Ride');
const Offer = require('../models/Offer');
const DriverProfile = require('../models/DriverProfile');
const { success, error, paginated } = require('../utils/apiResponse');
const logger = require('../utils/logger');
const { writeAuditLog } = require('../utils/auditLog');

const { ACTIVE: ACTIVE_STATUSES, OPEN, changeRideStatus } = require('../services/rideLifecycle');
const { legacyCityFilter, toRidePreview } = require('../services/ridePreview');
const DEFAULT_PRICES = {
  city_center: 55000,
  exact_address: 65000,
};

const coordinatesSchema = Joi.array()
  .ordered(Joi.number().min(-180).max(180).required(), Joi.number().min(-90).max(90).required())
  .length(2)
  .required()
  .messages({
    'array.length': 'Coordinates must be [longitude, latitude]',
  });

const pointSchema = Joi.object({
  address: Joi.string().trim().min(1).max(300).required(),
  location: Joi.object({
    coordinates: coordinatesSchema,
  }).required(),
}).required();

const createRideSchema = Joi.object({
  startPoint: pointSchema,
  endPoint: pointSchema,
  originCity: Joi.string().trim().max(80).allow('', null),
  destinationCity: Joi.string().trim().max(80).allow('', null),
  proposedPrice: Joi.number().min(1000).allow(null, ''),
  passengerCount: Joi.number().integer().min(1).max(8).default(1),
  notes: Joi.string().trim().max(500).allow('', null),
  dropoffType: Joi.string().valid('city_center', 'exact_address').default('city_center'),
  amenities: Joi.object({
    ac: Joi.boolean(),
    luggage: Joi.boolean(),
    femaleOnly: Joi.boolean(),
    nonSmoking: Joi.boolean(),
  }).default({}),
  rideType: Joi.string().valid('passenger', 'parcel').default('passenger'),
  scheduledAt: Joi.date().iso().allow(null, ''),
  parcelDetails: Joi.object({
    weightKg: Joi.number().min(0.1).max(100).allow(null, ''),
    description: Joi.string().trim().max(200).allow(null, ''),
    receiverPhone: Joi.string().trim().max(30).allow(null, ''),
  }).optional(),
});

/**
 * POST /api/rides
 * Create a new ride request
 */
async function createRide(req, res, next) {
  try {
    const { error: validationError, value } = createRideSchema.validate(req.body, {
      abortEarly: false,
      stripUnknown: true,
    });
    if (validationError) {
      const messages = validationError.details.map((d) => d.message.replace(/"/g, "'"));
      return error(res, `Validation failed: ${messages.join('; ')}`, 400);
    }

    const {
      startPoint,
      endPoint,
      originCity,
      destinationCity,
      proposedPrice,
      passengerCount,
      notes,
      dropoffType,
      amenities,
      rideType,
      scheduledAt,
      parcelDetails,
    } = value;

    const normalizedPrice = proposedPrice === undefined || proposedPrice === null || proposedPrice === ''
      ? DEFAULT_PRICES[dropoffType]
      : Number(proposedPrice);

    // Check if user already has an active ride
    const activeRide = await Ride.findOne({
      passenger: req.user._id,
      status: { $in: ACTIVE_STATUSES },
    });

    if (activeRide) {
      return error(res, 'You already have an active ride. Cancel it first.', 409);
    }

    const ride = await Ride.create({
      passenger: req.user._id,
      startPoint: {
        address: startPoint.address,
        location: {
          type: 'Point',
          coordinates: startPoint.location.coordinates,
        },
      },
      endPoint: {
        address: endPoint.address,
        location: {
          type: 'Point',
          coordinates: endPoint.location.coordinates,
        },
      },
      originCity: originCity ? String(originCity).trim() : undefined,
      destinationCity: destinationCity ? String(destinationCity).trim() : undefined,
      proposedPrice: normalizedPrice,
      dropoffType,
      passengerCount: rideType === 'parcel' ? 1 : passengerCount,
      notes,
      amenities,
      rideType,
      scheduledAt: scheduledAt ? new Date(scheduledAt) : null,
      parcelDetails: rideType === 'parcel' ? parcelDetails : undefined,
      shareToken: crypto.randomBytes(8).toString('hex'),
      status: 'pending',
    });

    await ride.populate('passenger', 'firstName lastName phoneNumber avatar');

    // Emit to drivers via socket
    const io = req.app.get('io');
    if (io) {
      io.to('drivers_online').emit('ride:new', { ride: toRidePreview(ride) });
    }

    logger.info(`Ride created: ${ride._id} by user ${req.user._id}`);
    return success(res, { ride }, 'Ride created successfully', 201);
  } catch (err) {
    next(err);
  }
}

/**
 * GET /api/rides/active
 * Get user's active ride
 */
async function getActiveRide(req, res, next) {
  try {
    const ride = await Ride.findOne({
      passenger: req.user._id,
      status: { $in: ACTIVE_STATUSES },
    })
      .populate('passenger', 'firstName lastName phoneNumber avatar')
      .populate({
        path: 'acceptedOffer',
        populate: { path: 'driver', select: 'firstName lastName phoneNumber avatar' },
      });

    if (!ride) {
      return success(res, { ride: null }, 'No active ride found');
    }

    return success(res, { ride }, 'Active ride retrieved');
  } catch (err) {
    next(err);
  }
}

/**
 * GET /api/rides/history
 * Get completed/cancelled ride history with pagination
 */
async function getRideHistory(req, res, next) {
  try {
    const page = Math.max(1, parseInt(req.query.page) || 1);
    const limit = Math.min(50, Math.max(1, parseInt(req.query.limit) || 10));
    const skip = (page - 1) * limit;

    const terminalStatuses = ['completed', 'cancelled'];
    const { status } = req.query;
    if (status !== undefined && !terminalStatuses.includes(status)) {
      return error(res, 'Invalid ride history status', 400);
    }

    const query = {
      passenger: req.user._id,
      status: status || { $in: terminalStatuses },
    };

    const [rides, total] = await Promise.all([
      Ride.find(query)
        .populate('passenger', 'firstName lastName phoneNumber')
        .populate({
          path: 'acceptedOffer',
          populate: { path: 'driver', select: 'firstName lastName phoneNumber avatar' },
        })
        .sort({ createdAt: -1, _id: -1 })
        .skip(skip)
        .limit(limit),
      Ride.countDocuments(query),
    ]);

    return paginated(res, rides, total, page, limit, 'Ride history retrieved');
  } catch (err) {
    next(err);
  }
}

/**
 * GET /api/rides/active-list
 * Get active ride requests for drivers
 */
async function getActiveRides(req, res, next) {
  try {
    const page = Math.max(1, parseInt(req.query.page) || 1);
    const limit = Math.min(50, Math.max(1, parseInt(req.query.limit) || 20));
    const skip = (page - 1) * limit;

    const query = { status: { $in: OPEN } };
    const showFullDetails = ['admin', 'moderator'].includes(req.user.role);
    const listing = Ride.find(query).sort({ createdAt: -1 }).skip(skip).limit(limit);
    if (showFullDetails) listing.populate('passenger', 'firstName lastName phoneNumber avatar');

    const [rides, total] = await Promise.all([
      listing,
      Ride.countDocuments(query),
    ]);

    const visibleRides = showFullDetails ? rides : rides.map(toRidePreview);
    return paginated(res, visibleRides, total, page, limit, 'Active rides retrieved');
  } catch (err) {
    next(err);
  }
}
/**
 * GET /api/rides/:id
 * Get ride by ID
 */
async function getRideById(req, res, next) {
  try {
    const ride = await Ride.findById(req.params.id)
      .populate('passenger', 'firstName lastName phoneNumber avatar')
      .populate({
        path: 'acceptedOffer',
        populate: { path: 'driver', select: 'firstName lastName phoneNumber avatar' },
      });

    if (!ride) {
      return error(res, 'Ride not found', 404);
    }

    const isParticipant = [ride.passenger?._id, ride.acceptedOffer?.driver?._id]
      .some((id) => String(id) === String(req.user._id));
    const isAdmin = ['admin', 'moderator'].includes(req.user.role);
    if (isParticipant || isAdmin) {
      return success(res, { ride }, 'Ride retrieved successfully');
    }
    if (req.user.role === 'driver' && OPEN.includes(ride.status)) {
      return success(res, { ride: toRidePreview(ride) }, 'Ride retrieved successfully');
    }
    return error(res, 'Access denied', 403);
  } catch (err) {
    next(err);
  }
}

/**
 * PATCH /api/rides/:id/cancel
 * Cancel a ride
 */
async function cancelRide(req, res, next) {
  try {
    const reason = req.body?.reason;
    if (reason != null && (typeof reason !== 'string' || reason.length > 500)) {
      return error(res, 'Invalid cancellation reason', 400);
    }
    const { ride } = await changeRideStatus({
      rideId: req.params.id, status: 'cancelled', actor: req.user, reason,
      admin: ['admin', 'moderator'].includes(req.user.role), io: req.app.get('io'),
    });
    return success(res, { ride }, 'Ride cancelled successfully');
  } catch (err) {
    next(err);
  }
}

async function updateRideStatus(req, res, next) {
  try {
    const { status, reason } = req.body;
    if (!['pending', 'offered', 'accepted', 'in_progress', 'completed', 'cancelled'].includes(status)) {
      return error(res, 'Invalid ride status', 400);
    }
    if (reason != null && (typeof reason !== 'string' || reason.length > 500)) {
      return error(res, 'Invalid reason', 400);
    }
    const { ride, previousStatus } = await changeRideStatus({
      rideId: req.params.id, status, actor: req.user, reason, admin: true, io: req.app.get('io'),
    });
    if (previousStatus !== status) {
      await writeAuditLog(req, {
        action: 'ride.status_update', entityType: 'ride', entityId: ride._id,
        metadata: { previousStatus, nextStatus: status, reason: reason || null },
      });
    }
    await ride.populate('passenger', 'firstName lastName phoneNumber avatar');
    await ride.populate({
      path: 'acceptedOffer', populate: { path: 'driver', select: 'firstName lastName phoneNumber avatar' },
    });
    return success(res, { ride }, 'Ride status updated successfully');
  } catch (err) {
    next(err);
  }
}

/**
 * GET /api/rides/search
 * Search rides by address or date range
 */
async function searchRides(req, res, next) {
  try {
    const { q, startDate, endDate, status, minPrice, maxPrice, dropoffType } = req.query;
    const page = Math.max(1, parseInt(req.query.page) || 1);
    const limit = Math.min(50, Math.max(1, parseInt(req.query.limit) || 20));
    const skip = (page - 1) * limit;

    const query = {};

    const term = typeof q === 'string' ? q.trim().slice(0, 160) : '';
    const isDriver = req.user.role === 'driver';
    if (term && !isDriver) {
      query.$text = { $search: term };
    }

    if (status) {
      query.status = status;
    }

    if (startDate || endDate) {
      query.createdAt = {};
      if (startDate) query.createdAt.$gte = new Date(startDate);
      if (endDate) query.createdAt.$lte = new Date(endDate);
    }

    if (minPrice || maxPrice) {
      query.proposedPrice = {};
      if (minPrice) query.proposedPrice.$gte = Number(minPrice);
      if (maxPrice) query.proposedPrice.$lte = Number(maxPrice);
    }

    if (dropoffType && Object.hasOwn(DEFAULT_PRICES, dropoffType)) {
      query.dropoffType = dropoffType;
    }

    let assignedOfferIds;
    if (!['admin', 'moderator', 'driver'].includes(req.user.role)) {
      query.passenger = req.user._id;
    } else if (isDriver) {
      const assignments = await Offer.find({ driver: req.user._id, status: 'accepted' }).distinct('_id');
      assignedOfferIds = new Set(assignments.map(String));
      const openRides = { status: { $in: OPEN } };
      const participantRides = { $or: [{ passenger: req.user._id }, { acceptedOffer: { $in: assignments } }] };
      query.$or = [openRides, participantRides];
      if (term) {
        const match = new RegExp(term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
        openRides.$or = [{ originCity: match }, { destinationCity: match }];
        const legacyOrigin = legacyCityFilter('originCity', 'startPoint.address', term);
        const legacyDestination = legacyCityFilter('destinationCity', 'endPoint.address', term);
        if (legacyOrigin) openRides.$or.push(legacyOrigin, legacyDestination);
        query.$or[1] = {
          $and: [participantRides, { $or: [{ 'startPoint.address': match }, { 'endPoint.address': match }] }],
        };
      }
    }

    const [rides, total] = await Promise.all([
      Ride.find(query)
        .populate('passenger', 'firstName lastName phoneNumber')
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit),
      Ride.countDocuments(query),
    ]);

    const visibleRides = isDriver ? rides.map((ride) => {
      const isParticipant = String(ride.passenger?._id) === String(req.user._id) ||
        assignedOfferIds.has(String(ride.acceptedOffer));
      return isParticipant ? ride : toRidePreview(ride);
    }) : rides;
    return paginated(res, visibleRides, total, page, limit, 'Rides search results');
  } catch (err) {
    next(err);
  }
}

/**
 * POST /api/rides/:id/review
 * Passenger leaves a rating for the driver after a completed ride
 */
async function reviewRide(req, res, next) {
  try {
    const { rating } = req.body;
    const numRating = Number(rating);

    if (!Number.isInteger(numRating) || numRating < 1 || numRating > 5) {
      return error(res, 'Rating must be an integer between 1 and 5', 400);
    }

    const ride = await Ride.findById(req.params.id)
      .populate({
        path: 'acceptedOffer',
        populate: { path: 'driver', select: '_id' },
      });

    if (!ride) {
      return error(res, 'Ride not found', 404);
    }

    if (ride.passenger.toString() !== req.user._id.toString()) {
      return error(res, 'Only the ride passenger can leave a review', 403);
    }

    if (ride.status !== 'completed') {
      return error(res, 'Can only review completed rides', 400);
    }

    if (ride.isReviewed) {
      return error(res, 'You have already reviewed this ride', 409);
    }

    if (!ride.acceptedOffer?.driver) {
      return error(res, 'No driver found for this ride', 400);
    }

    const driverId = ride.acceptedOffer.driver._id;

    // Update ride
    ride.isReviewed = true;
    ride.passengerRating = numRating;
    await ride.save();

    // Update driver's rolling average rating
    const driverProfile = await DriverProfile.findOne({ user: driverId });
    if (driverProfile) {
      const totalRatings = driverProfile.totalRides || 1;
      const currentRating = driverProfile.rating || 5;
      // Weighted rolling average
      const newRating = ((currentRating * totalRatings) + numRating) / (totalRatings + 1);
      driverProfile.rating = Math.min(5, Math.max(0, parseFloat(newRating.toFixed(2))));
      await driverProfile.save();
    }

    logger.info(`Ride ${ride._id} reviewed by passenger ${req.user._id} with rating ${numRating}`);
    return success(res, { rating: numRating, isReviewed: true }, 'Review submitted successfully');
  } catch (err) {
    next(err);
  }
}

async function startRide(req, res, next) {
  try {
    const { ride } = await changeRideStatus({
      rideId: req.params.id, status: 'in_progress', actor: req.user, io: req.app.get('io'),
    });
    return success(res, { status: ride.status }, 'Ride started successfully');
  } catch (err) {
    next(err);
  }
}

/**
 * PATCH /api/rides/:id/complete
 * Driver marks a ride as completed
 */
async function completeRide(req, res, next) {
  try {
    const { ride } = await changeRideStatus({
      rideId: req.params.id, status: 'completed', actor: req.user,
      admin: ['admin', 'moderator'].includes(req.user.role), io: req.app.get('io'),
    });
    await ride.populate('passenger', 'firstName lastName phoneNumber');
    await ride.populate({
      path: 'acceptedOffer', populate: { path: 'driver', select: '_id firstName lastName' },
    });
    return success(res, { ride }, 'Ride completed successfully');
  } catch (err) {
    next(err);
  }
}

/**
 * GET /api/rides/:id/status
 * Lightweight poll endpoint for ride status and driver location
 */
async function getRideStatus(req, res, next) {
  try {
    const ride = await Ride.findById(req.params.id)
      .select('status acceptedOffer cancelledBy cancellationReason updatedAt')
      .populate({
        path: 'acceptedOffer',
        select: 'offeredPrice driver',
        populate: {
          path: 'driver',
          select: 'firstName lastName avatar phoneNumber isOnline',
        },
      });

    if (!ride) {
      return error(res, 'Ride not found', 404);
    }

    if (ride.passenger?.toString() !== req.user._id.toString() &&
        !['admin', 'moderator'].includes(req.user.role)) {
      // Also allow the driver who accepted
      const driverId = ride.acceptedOffer?.driver?._id?.toString();
      if (driverId !== req.user._id.toString()) {
        return error(res, 'Unauthorized', 403);
      }
    }

    return success(res, {
      status: ride.status,
      acceptedOffer: ride.acceptedOffer,
      cancelledBy: ride.cancelledBy,
      cancellationReason: ride.cancellationReason,
      updatedAt: ride.updatedAt,
    });
  } catch (err) {
    next(err);
  }
}

/**
 * GET /api/rides/public/track/:token
 * Public read-only live trip tracking for family/friends (no auth required)
 */
async function getPublicTrackByToken(req, res, next) {
  try {
    const ride = await Ride.findOne({ shareToken: req.params.token })
      .populate({
        path: 'acceptedOffer',
        select: 'carInfo offeredPrice driver',
        populate: { path: 'driver', select: 'firstName lastName isOnline' },
      })
      .lean();

    if (!ride) {
      return error(res, 'Safar havolasi topilmadi', 404);
    }

    const driverUser = ride.acceptedOffer?.driver;
    let driverLocation = null;
    if (driverUser?._id) {
      const driverProfile = await DriverProfile.findOne({ user: driverUser._id })
        .select('currentLocation')
        .lean();
      const coords = driverProfile?.currentLocation?.coordinates;
      if (Array.isArray(coords) && coords.length === 2 && (coords[0] !== 0 || coords[1] !== 0)) {
        driverLocation = driverProfile.currentLocation;
      }
    }

    return success(res, {
      track: {
        status: ride.status,
        rideType: ride.rideType || 'passenger',
        scheduledAt: ride.scheduledAt || null,
        originCity: ride.originCity,
        destinationCity: ride.destinationCity,
        startPoint: ride.startPoint,
        endPoint: ride.endPoint,
        updatedAt: ride.updatedAt,
        driver: driverUser
          ? {
              firstName: driverUser.firstName,
              isOnline: driverUser.isOnline,
              currentLocation: driverLocation,
            }
          : null,
        carInfo: ride.acceptedOffer?.carInfo || null,
      },
    });
  } catch (err) {
    next(err);
  }
}

module.exports = {
  createRide,
  getActiveRide,
  getRideHistory,
  getActiveRides,
  getRideById,
  cancelRide,
  updateRideStatus,
  searchRides,
  reviewRide,
  completeRide,
  startRide,
  getRideStatus,
  getPublicTrackByToken,
};

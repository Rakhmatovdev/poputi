'use strict';

const Joi = require('joi');
const DriverProfile = require('../models/DriverProfile');
const User = require('../models/User');
const Offer = require('../models/Offer');
const Ride = require('../models/Ride');
const redisClient = require('../config/redis');
const { success, error, paginated } = require('../utils/apiResponse');
const logger = require('../utils/logger');
const { writeAuditLog } = require('../utils/auditLog');

const currentYear = new Date().getFullYear();

const carProfileSchema = Joi.object({
  carBrand: Joi.string().trim().min(1).max(50).required(),
  carColor: Joi.string().trim().min(1).max(30).required(),
  carNumber: Joi.string().trim().min(1).max(20).required(),
  carYear: Joi.number().integer().min(1990).max(currentYear + 1).required(),
  totalSeats: Joi.number().integer().min(1).max(8).default(4),
  licenseExpiry: Joi.date().iso().allow(null, ''),
  insuranceExpiry: Joi.date().iso().allow(null, ''),
  inspectionExpiry: Joi.date().iso().allow(null, ''),
});

const carProfileUpdateSchema = Joi.object({
  carBrand: Joi.string().trim().min(1).max(50),
  carColor: Joi.string().trim().min(1).max(30),
  carNumber: Joi.string().trim().min(1).max(20),
  carYear: Joi.number().integer().min(1990).max(currentYear + 1),
  totalSeats: Joi.number().integer().min(1).max(8),
  licenseExpiry: Joi.date().iso().allow(null, ''),
  insuranceExpiry: Joi.date().iso().allow(null, ''),
  inspectionExpiry: Joi.date().iso().allow(null, ''),
});

function buildDocAlerts(profile) {
  if (!profile) return [];
  const now = Date.now();
  const soonMs = 30 * 24 * 60 * 60 * 1000;
  const fields = [
    { key: 'licenseExpiry', label: 'Haydovchilik guvohnomasi' },
    { key: 'insuranceExpiry', label: "Sug'urta polisi" },
    { key: 'inspectionExpiry', label: "Texnik ko'rik" },
  ];
  const alerts = [];
  for (const f of fields) {
    const raw = profile[f.key];
    if (!raw) continue;
    const ms = new Date(raw).getTime() - now;
    const daysLeft = Math.ceil(ms / (24 * 60 * 60 * 1000));
    if (daysLeft <= 30) {
      alerts.push({
        key: f.key,
        label: f.label,
        expiryDate: raw,
        daysLeft,
        status: daysLeft < 0 ? 'expired' : 'expiring_soon',
      });
    }
  }
  return alerts;
}

/**
 * POST /api/drivers/register-profile
 * Create driver profile for authenticated user
 */
async function registerProfile(req, res, next) {
  try {
    const { error: validationError, value } = carProfileSchema.validate(req.body, {
      abortEarly: false,
      stripUnknown: true,
    });
    if (validationError) {
      const messages = validationError.details.map((d) => d.message.replace(/"/g, "'"));
      return error(res, `Validation failed: ${messages.join('; ')}`, 400);
    }

    const {
      carBrand,
      carColor,
      carNumber,
      carYear,
      totalSeats,
      licenseExpiry,
      insuranceExpiry,
      inspectionExpiry,
    } = value;

    // Check if already has profile
    const existing = await DriverProfile.findOne({ user: req.user._id });
    if (existing) {
      return error(res, 'Driver profile already exists. Use update-profile to modify.', 409);
    }

    const profileData = {
      user: req.user._id,
      carBrand,
      carColor,
      carNumber: carNumber.toUpperCase(),
      carYear,
      totalSeats,
      licenseExpiry: licenseExpiry || null,
      insuranceExpiry: insuranceExpiry || null,
      inspectionExpiry: inspectionExpiry || null,
    };

    // Handle file uploads
    if (req.files) {
      if (req.files.licenseImage) {
        profileData.licenseImage = `/uploads/${req.files.licenseImage[0].filename}`;
      }
      if (req.files.carImage) {
        profileData.carImage = `/uploads/${req.files.carImage[0].filename}`;
      }
    }

    const driverProfile = await DriverProfile.create(profileData);

    // Update user role to driver
    await User.findByIdAndUpdate(req.user._id, { role: 'driver' });

    logger.info(`Driver profile created for user: ${req.user._id}`);

    return success(res, { driverProfile }, 'Driver profile created successfully. Awaiting approval.', 201);
  } catch (err) {
    next(err);
  }
}

/**
 * PUT /api/drivers/update-profile
 * Update driver's car info (resets approval)
 */
async function updateProfile(req, res, next) {
  try {
    const { error: validationError, value } = carProfileUpdateSchema.validate(req.body, {
      abortEarly: false,
      stripUnknown: true,
    });
    if (validationError) {
      const messages = validationError.details.map((d) => d.message.replace(/"/g, "'"));
      return error(res, `Validation failed: ${messages.join('; ')}`, 400);
    }

    const {
      carBrand,
      carColor,
      carNumber,
      carYear,
      totalSeats,
      licenseExpiry,
      insuranceExpiry,
      inspectionExpiry,
    } = value;

    const driverProfile = await DriverProfile.findOne({ user: req.user._id });
    if (!driverProfile) {
      return error(res, 'Driver profile not found', 404);
    }

    const updates = {};
    let requiresReapproval = false;
    if (carBrand !== undefined) { updates.carBrand = carBrand; requiresReapproval = true; }
    if (carColor !== undefined) { updates.carColor = carColor; requiresReapproval = true; }
    if (carNumber !== undefined) { updates.carNumber = carNumber.toUpperCase(); requiresReapproval = true; }
    if (carYear !== undefined) { updates.carYear = carYear; requiresReapproval = true; }
    if (totalSeats !== undefined) { updates.totalSeats = totalSeats; requiresReapproval = true; }
    if (licenseExpiry !== undefined) updates.licenseExpiry = licenseExpiry || null;
    if (insuranceExpiry !== undefined) updates.insuranceExpiry = insuranceExpiry || null;
    if (inspectionExpiry !== undefined) updates.inspectionExpiry = inspectionExpiry || null;

    // Handle file uploads
    if (req.files) {
      if (req.files.licenseImage) {
        updates.licenseImage = `/uploads/${req.files.licenseImage[0].filename}`;
        requiresReapproval = true;
      }
      if (req.files.carImage) {
        updates.carImage = `/uploads/${req.files.carImage[0].filename}`;
        requiresReapproval = true;
      }
    }

    // Reset approval when car/document core info changes
    if (requiresReapproval) {
      updates.isApproved = false;
    }

    const updated = await DriverProfile.findOneAndUpdate(
      { user: req.user._id },
      updates,
      { new: true, runValidators: true }
    ).populate('user', 'firstName lastName phoneNumber');

    return success(res, { driverProfile: updated }, 'Driver profile updated. Re-approval required.');
  } catch (err) {
    next(err);
  }
}

/**
 * PATCH /api/drivers/toggle-online
 * Toggle driver online/offline status
 */
async function toggleOnline(req, res, next) {
  try {
    const driverProfile = await DriverProfile.findOne({ user: req.user._id });
    if (!driverProfile) {
      return error(res, 'Driver profile not found', 404);
    }

    if (!driverProfile.isApproved) {
      return error(res, 'Driver profile is not approved yet', 403);
    }

    const newOnlineStatus = !req.user.isOnline;

    // Update in DB
    await User.findByIdAndUpdate(req.user._id, { isOnline: newOnlineStatus });

    // Update in Redis
    const redisKey = `online:${req.user._id}`;
    if (newOnlineStatus) {
      await redisClient.setex(redisKey, 30, '1');
      await redisClient.sadd('drivers:online', req.user._id.toString());
    } else {
      await redisClient.del(redisKey);
      await redisClient.srem('drivers:online', req.user._id.toString());
    }

    const status = newOnlineStatus ? 'online' : 'offline';
    logger.info(`Driver ${req.user._id} is now ${status}`);

    return success(res, { isOnline: newOnlineStatus }, `Driver is now ${status}`);
  } catch (err) {
    next(err);
  }
}

/**
 * PATCH /api/drivers/:id/approve
 * Approve a driver (admin only)
 */
async function approveDriver(req, res, next) {
  try {
    const driverProfile = await DriverProfile.findOne({
      $or: [{ user: req.params.id }, { _id: req.params.id }],
    });
    if (!driverProfile) {
      return error(res, 'Driver profile not found', 404);
    }

    driverProfile.isApproved = true;
    await driverProfile.save();

    logger.info(`Driver ${req.params.id} approved by admin ${req.user._id}`);

    return success(res, { driverProfile }, 'Driver approved successfully');
  } catch (err) {
    next(err);
  }
}

/**
 * PATCH /api/drivers/:id/reject
 * Reject a driver profile (admin only)
 */
async function rejectDriver(req, res, next) {
  try {
    const driverProfile = await DriverProfile.findOne({
      $or: [{ user: req.params.id }, { _id: req.params.id }],
    });
    if (!driverProfile) {
      return error(res, 'Driver profile not found', 404);
    }

    driverProfile.isApproved = false;
    await driverProfile.save();
    await User.findByIdAndUpdate(driverProfile.user, { isOnline: false });
    await redisClient.del(`online:${driverProfile.user}`);
    await redisClient.srem('drivers:online', driverProfile.user.toString());

    logger.info(`Driver ${req.params.id} rejected by admin ${req.user._id}`);

    return success(res, { driverProfile }, 'Driver rejected successfully');
  } catch (err) {
    next(err);
  }
}

/**
 * GET /api/drivers
 * Get all drivers with pagination and filters (admin only)
 */
async function getAllDrivers(req, res, next) {
  try {
    const page = Math.max(1, parseInt(req.query.page) || 1);
    const limit = Math.min(100, Math.max(1, parseInt(req.query.limit) || 20));
    const skip = (page - 1) * limit;
    const isApproved = req.query.isApproved;
    const search = req.query.search;

    const query = {};

    if (isApproved !== undefined) {
      query.isApproved = isApproved === 'true';
    }

    if (search) {
      query.$text = { $search: search };
    }

    const [drivers, total] = await Promise.all([
      DriverProfile.find(query)
        .populate('user', 'firstName lastName phoneNumber isActive isOnline')
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit),
      DriverProfile.countDocuments(query),
    ]);

    return paginated(res, drivers, total, page, limit, 'Drivers retrieved successfully');
  } catch (err) {
    next(err);
  }
}

/**
 * GET /api/drivers/me
 * Get current driver's profile
 */
async function getMyProfile(req, res, next) {
  try {
    const driverProfile = await DriverProfile.findOne({ user: req.user._id }).populate('user', 'firstName lastName phoneNumber avatar');
    if (!driverProfile) {
      return error(res, 'Driver profile not found', 404);
    }
    return success(res, {
      driverProfile,
      docAlerts: buildDocAlerts(driverProfile),
    }, 'Driver profile retrieved successfully');
  } catch (err) {
    next(err);
  }
}

/**
 * PATCH /api/drivers/location
 * Update current driver's location
 */
async function updateLocation(req, res, next) {
  try {
    const { coordinates } = req.body;

    const isValidCoordinates =
      Array.isArray(coordinates) &&
      coordinates.length === 2 &&
      coordinates.every((n) => typeof n === 'number' && Number.isFinite(n)) &&
      coordinates[0] >= -180 && coordinates[0] <= 180 &&
      coordinates[1] >= -90 && coordinates[1] <= 90;

    if (!isValidCoordinates) {
      return error(res, 'Coordinates must be [longitude, latitude] within valid ranges', 400);
    }

    const driverProfile = await DriverProfile.findOneAndUpdate(
      { user: req.user._id },
      { currentLocation: { type: 'Point', coordinates } },
      { new: true, runValidators: true }
    );

    if (!driverProfile) {
      return error(res, 'Driver profile not found', 404);
    }

    const io = req.app.get('io');
    if (io) {
      io.to('drivers_online').emit('driver:location', {
        driverId: req.user._id,
        coordinates,
      });
    }

    return success(res, { currentLocation: driverProfile.currentLocation }, 'Location updated successfully');
  } catch (err) {
    next(err);
  }
}

/**
 * GET /api/drivers/history
 * Get rides where current driver had an accepted offer
 */
async function getDriverHistory(req, res, next) {
  try {
    const page = Math.max(1, parseInt(req.query.page) || 1);
    const limit = Math.min(50, Math.max(1, parseInt(req.query.limit) || 10));
    const skip = (page - 1) * limit;

    const acceptedOffers = await Offer.find({ driver: req.user._id, status: 'accepted' }).select('ride');
    const rideIds = acceptedOffers.map((offer) => offer.ride);
    const query = { _id: { $in: rideIds } };
    if (req.query.status && ['completed', 'cancelled', 'accepted', 'in_progress'].includes(req.query.status)) {
      query.status = req.query.status;
    }

    const [rides, total] = await Promise.all([
      Ride.find(query)
        .populate('passenger', 'firstName lastName phoneNumber avatar')
        .populate({
          path: 'acceptedOffer',
          populate: { path: 'driver', select: 'firstName lastName phoneNumber avatar' },
        })
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit),
      Ride.countDocuments(query),
    ]);

    return paginated(res, rides, total, page, limit, 'Driver ride history retrieved');
  } catch (err) {
    next(err);
  }
}

/**
 * GET /api/drivers/stats
 * Driver earnings & performance analytics (today, 7-day breakdown, all-time)
 */
async function getDriverStats(req, res, next) {
  try {
    const [profile, acceptedOffers] = await Promise.all([
      DriverProfile.findOne({ user: req.user._id }).lean(),
      Offer.find({ driver: req.user._id, status: 'accepted' }).select('ride offeredPrice').lean(),
    ]);

    const offerByRide = new Map(acceptedOffers.map((o) => [o.ride.toString(), o.offeredPrice || 0]));
    const rideIds = acceptedOffers.map((o) => o.ride);

    const completedRides = await Ride.find({
      _id: { $in: rideIds },
      status: 'completed',
    })
      .select('proposedPrice cashPayment passengerRating updatedAt createdAt')
      .lean();

    const now = new Date();
    const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const sevenDaysAgo = new Date(todayStart);
    sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 6);

    const dailyMap = new Map();
    for (let i = 0; i < 7; i += 1) {
      const d = new Date(sevenDaysAgo);
      d.setDate(sevenDaysAgo.getDate() + i);
      const key = d.toISOString().slice(0, 10);
      dailyMap.set(key, { date: key, earnings: 0, rides: 0 });
    }

    let todayEarnings = 0;
    let todayRides = 0;
    let totalEarnings = 0;
    let weekEarnings = 0;

    for (const ride of completedRides) {
      const fare = ride.cashPayment?.amount ?? offerByRide.get(ride._id.toString()) ?? ride.proposedPrice ?? 0;
      const dt = new Date(ride.updatedAt || ride.createdAt);
      const key = dt.toISOString().slice(0, 10);

      totalEarnings += fare;
      if (dt >= todayStart) {
        todayEarnings += fare;
        todayRides += 1;
      }
      if (dailyMap.has(key)) {
        const entry = dailyMap.get(key);
        entry.earnings += fare;
        entry.rides += 1;
        weekEarnings += fare;
      }
    }

    return success(res, {
      stats: {
        todayEarnings,
        todayRides,
        weekEarnings,
        totalEarnings,
        totalCompleted: completedRides.length,
        rating: profile?.rating ?? 5.0,
        dailyChart: Array.from(dailyMap.values()),
      },
    });
  } catch (err) {
    next(err);
  }
}

module.exports = {
  registerProfile,
  updateProfile,
  toggleOnline,
  approveDriver,
  rejectDriver,
  getAllDrivers,
  getMyProfile,
  updateLocation,
  getDriverHistory,
  getDriverStats,
};

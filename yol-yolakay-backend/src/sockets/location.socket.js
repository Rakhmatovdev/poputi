'use strict';

const DriverProfile = require('../models/DriverProfile');
const Ride = require('../models/Ride');
const Offer = require('../models/Offer');
const logger = require('../utils/logger');

// Throttle map: userId -> lastUpdateTime
const locationUpdateThrottle = new Map();
const THROTTLE_MS = 2000; // Update location at most every 2 seconds

/**
 * Register location-related socket event handlers
 * @param {Object} socket - Socket.io socket instance
 * @param {Object} io - Socket.io server instance
 */
function registerLocationHandlers(socket, io) {
  const userId = socket.user?.userId;
  const userRole = socket.user?.role;

  /**
   * driver:location:update - Driver broadcasts location update
   * Data: { lat, lng, rideId (optional) }
   */
  socket.on('driver:location:update', async ({ lat, lng, rideId }) => {
    try {
      if (userRole !== 'driver') {
        return; // Silently ignore non-drivers
      }

      if (lat === undefined || lng === undefined) {
        socket.emit('error', { message: 'lat and lng are required' });
        return;
      }

      // Validate coordinates
      if (!Number.isFinite(lat) || !Number.isFinite(lng) || lat < -90 || lat > 90 || lng < -180 || lng > 180) {
        socket.emit('error', { message: 'Invalid coordinates' });
        return;
      }

      if (rideId) {
        const ride = await Ride.findOne({ _id: rideId, status: { $in: ['accepted', 'in_progress'] } })
          .select('acceptedOffer');
        const assigned = ride?.acceptedOffer && await Offer.exists({ _id: ride.acceptedOffer, driver: userId });
        if (!assigned) return;
      }

      // Throttle check
      const now = Date.now();
      const lastUpdate = locationUpdateThrottle.get(userId) || 0;

      if (now - lastUpdate < THROTTLE_MS) {
        // Throttled: skip DB update but still emit to room
        if (rideId) {
          socket.to(`ride_${rideId}`).emit('driver:location', {
            driverId: userId,
            lat,
            lng,
            timestamp: now,
          });
        }
        return;
      }

      locationUpdateThrottle.set(userId, now);

      // Update DriverProfile location in DB
      await DriverProfile.findOneAndUpdate(
        { user: userId },
        {
          currentLocation: {
            type: 'Point',
            coordinates: [lng, lat], // GeoJSON format: [longitude, latitude]
          },
        }
      );

      // Emit to the specific ride room if in a ride
      if (rideId) {
        socket.to(`ride_${rideId}`).emit('driver:location', {
          driverId: userId,
          lat,
          lng,
          timestamp: now,
        });
      }

      logger.debug(`Driver ${userId} location updated: [${lat}, ${lng}]`);
    } catch (error) {
      logger.error('driver:location:update error:', error.message);
    }
  });

  /**
   * passenger:nearby:drivers - Request nearby available drivers
   * Data: { lat, lng, radiusKm }
   */
  socket.on('passenger:nearby:drivers', async ({ lat, lng, radiusKm = 5 }) => {
    try {
      if (lat === undefined || lng === undefined) {
        socket.emit('error', { message: 'lat and lng are required' });
        return;
      }

      if (!Number.isFinite(lat) || !Number.isFinite(lng) || Math.abs(lat) > 90 || Math.abs(lng) > 180) return;
      const radiusInMeters = Math.min(25, Math.max(1, Number(radiusKm) || 5)) * 1000;

      const nearbyDrivers = await DriverProfile.find({
        isApproved: true,
        currentLocation: {
          $nearSphere: {
            $geometry: {
              type: 'Point',
              coordinates: [lng, lat],
            },
            $maxDistance: radiusInMeters,
          },
        },
      })
        .populate('user', 'firstName lastName isOnline')
        .select('carBrand carColor carNumber rating currentLocation')
        .limit(20);

      // Filter to only online drivers
      const onlineDrivers = nearbyDrivers.filter((d) => d.user?.isOnline);

      socket.emit('nearby:drivers', {
        drivers: onlineDrivers.map((d) => ({
          driverId: d.user._id,
          name: `${d.user.firstName || ''} ${d.user.lastName || ''}`.trim(),
          carBrand: d.carBrand,
          carColor: d.carColor,
          carNumber: d.carNumber,
          rating: d.rating,
          location: {
            lat: d.currentLocation.coordinates[1],
            lng: d.currentLocation.coordinates[0],
          },
        })),
        count: onlineDrivers.length,
      });
    } catch (error) {
      logger.error('passenger:nearby:drivers error:', error.message);
      socket.emit('error', { message: 'Failed to get nearby drivers' });
    }
  });

  // Clean up throttle entry on disconnect
  socket.on('disconnect', () => {
    locationUpdateThrottle.delete(userId);
  });
}

module.exports = registerLocationHandlers;

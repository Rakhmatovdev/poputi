'use strict';

const Ride = require('../models/Ride');
const Offer = require('../models/Offer');
const { changeRideStatus } = require('../services/rideLifecycle');
const logger = require('../utils/logger');

/**
 * Register ride-related socket event handlers
 * @param {Object} socket - Socket.io socket instance
 * @param {Object} io - Socket.io server instance
 */
function registerRideHandlers(socket, io) {
  const userId = socket.user?.userId;

  /**
   * ride:join - Join a ride room to receive updates
   * Data: { rideId }
   */
  socket.on('ride:join', async ({ rideId }) => {
    try {
      if (!rideId) return;

      const ride = await Ride.findById(rideId);
      if (!ride) {
        socket.emit('error', { message: 'Ride not found' });
        return;
      }

      // Verify user is a participant
      const isParticipant =
        ride.passenger.toString() === userId ||
        (ride.acceptedOffer &&
          (await Offer.findOne({ _id: ride.acceptedOffer, driver: userId })));

      if (isParticipant) {
        socket.join(`ride_${rideId}`);
        logger.debug(`User ${userId} joined ride room: ride_${rideId}`);
        socket.emit('ride:joined', { rideId });
      }
    } catch (error) {
      logger.error('ride:join error:', error.message);
      socket.emit('error', { message: 'Failed to join ride room' });
    }
  });

  /**
   * ride:create - Broadcast new ride to online drivers
   * Data: { rideId }
   */
  socket.on('ride:create', async ({ rideId }) => {
    try {
      if (!rideId) return;

      const ride = await Ride.findById(rideId).populate(
        'passenger',
        'firstName lastName phoneNumber'
      );

      if (!ride || ride.passenger?._id.toString() !== userId || !['pending', 'offered'].includes(ride.status)) {
        socket.emit('error', { message: 'Invalid ride or unauthorized' });
        return;
      }

      // Join the ride room
      socket.join(`ride_${rideId}`);

      // Broadcast to all online drivers
      io.to('drivers_online').emit('ride:new', { ride });
      logger.info(`Ride ${rideId} broadcast to drivers by user ${userId}`);
    } catch (error) {
      logger.error('ride:create socket error:', error.message);
    }
  });

  /**
   * ride:cancel - Cancel a ride and notify all participants
   * Data: { rideId }
   */
  async function updateStatus(rideId, status) {
    try {
      await changeRideStatus({ rideId, status, actor: { _id: userId }, io });
    } catch (error) {
      logger.error('Ride status update failed:', error.message);
      socket.emit('error', { message: error.status ? error.message : 'Failed to update ride' });
    }
  }

  socket.on('ride:cancel', ({ rideId } = {}) => updateStatus(rideId, 'cancelled'));

  socket.on('ride:status:update', ({ rideId, status } = {}) => {
    if (!['in_progress', 'completed'].includes(status)) {
      socket.emit('error', { message: 'Invalid status' });
      return;
    }
    return updateStatus(rideId, status);
  });

}

module.exports = registerRideHandlers;

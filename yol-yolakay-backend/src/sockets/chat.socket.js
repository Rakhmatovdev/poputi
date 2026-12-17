'use strict';

const Message = require('../models/Message');
const Ride = require('../models/Ride');
const Offer = require('../models/Offer');
const notificationService = require('../services/notificationService');
const logger = require('../utils/logger');

/**
 * Register chat-related socket event handlers
 * @param {Object} socket - Socket.io socket instance
 * @param {Object} io - Socket.io server instance
 */
function registerChatHandlers(socket, io) {
  const userId = socket.user?.userId;

  /**
   * message:send - Send a chat message in a ride room
   * Data: { rideId, text, receiverId, type?, imageUrl?, location? }
   */
  socket.on('message:send', async ({ rideId, text, receiverId, type = 'text', imageUrl = null, location = null }) => {
    try {
      if (typeof rideId !== 'string' || typeof receiverId !== 'string') {
        socket.emit('error', { message: 'rideId and receiverId are required' });
        return;
      }

      const msgType = ['text', 'image', 'location'].includes(type) ? type : 'text';
      let normalizedText = typeof text === 'string' ? text.trim() : '';
      let validImageUrl = null;
      let validLocation = undefined;

      if (msgType === 'image') {
        if (typeof imageUrl !== 'string' || !imageUrl.startsWith('/uploads/')) {
          socket.emit('error', { message: 'Valid uploaded imageUrl is required' });
          return;
        }
        validImageUrl = imageUrl;
        if (!normalizedText) normalizedText = 'Rasm';
      } else if (msgType === 'location') {
        const lat = Number(location?.lat);
        const lng = Number(location?.lng);
        if (!Number.isFinite(lat) || lat < -90 || lat > 90 || !Number.isFinite(lng) || lng < -180 || lng > 180) {
          socket.emit('error', { message: 'Valid location coordinates are required' });
          return;
        }
        const label = typeof location?.label === 'string' ? location.label.trim().slice(0, 200) : '';
        validLocation = { lat, lng, label };
        if (!normalizedText) normalizedText = label || 'Joylashuv yuborildi';
      } else {
        if (normalizedText.length === 0) {
          socket.emit('error', { message: 'Message cannot be empty' });
          return;
        }
      }

      if (normalizedText.length > 2000) {
        socket.emit('error', { message: 'Message too long (max 2000 characters)' });
        return;
      }

      // Validate ride exists and user is a participant
      const ride = await Ride.findById(rideId);
      if (!ride) {
        socket.emit('error', { message: 'Ride not found' });
        return;
      }

      const offer = ride.acceptedOffer && await Offer.findById(ride.acceptedOffer).select('driver');
      const passenger = String(ride.passenger);
      const driver = offer && String(offer.driver);
      if (!driver || !((userId === passenger && receiverId === driver) ||
          (userId === driver && receiverId === passenger))) {
        socket.emit('error', { message: 'Access denied' });
        return;
      }

      // Save message to DB
      const message = await Message.create({
        ride: rideId,
        sender: userId,
        receiver: receiverId,
        text: normalizedText,
        type: msgType,
        imageUrl: validImageUrl,
        location: validLocation,
        isRead: false,
      });

      await message.populate('sender', 'firstName lastName avatar');
      await message.populate('receiver', 'firstName lastName avatar');

      // Emit to the ride room
      io.to(`ride_${rideId}`).emit('message:new', { message, rideId });

      await notificationService.notify(io, {
        recipient: receiverId,
        type: 'chat_message',
        title: 'Yangi xabar',
        body: 'Safaringiz bo‘yicha yangi xabar bor',
        data: { rideId, messageId: message._id, senderId: userId },
      }).catch(() => logger.error('Could not save chat notification'));

      // Acknowledge to sender
      socket.emit('message:sent', {
        messageId: message._id,
        rideId,
        timestamp: message.createdAt,
      });

      logger.debug(`Message sent in ride ${rideId} by user ${userId}`);
    } catch (error) {
      logger.error('message:send error:', error.message);
      socket.emit('error', { message: 'Failed to send message' });
    }
  });

  /**
   * message:read - Mark messages as read
   * Data: { rideId, messageIds }
   */
  socket.on('message:read', async ({ rideId, messageIds }) => {
    try {
      if (!rideId || !Array.isArray(messageIds) || !messageIds.length || messageIds.length > 100) {
        return;
      }

      // Validate rideId and confirm user is a participant
      if (rideId) {
        const ride = await Ride.findById(rideId);
        if (!ride) return;

        const isPassenger = ride.passenger.toString() === userId;
        if (!isPassenger) {
            const hasAcceptedOffer = ride.acceptedOffer
            ? await Offer.exists({ _id: ride.acceptedOffer, driver: userId })
            : false;
          if (!hasAcceptedOffer) return; // Not a participant - silently ignore
        }
      }

      const receivedIds = await Message.distinct('_id', {
        _id: { $in: messageIds },
        ride: rideId,
        receiver: userId,
      });
      if (!receivedIds.length) return;
      await Message.updateMany({ _id: { $in: receivedIds }, isRead: false }, { isRead: true, readAt: new Date() });

      // Notify sender about read status
      socket.to(`ride_${rideId}`).emit('message:read:ack', {
        messageIds: receivedIds,
        readBy: userId,
        rideId,
      });
    } catch (error) {
      logger.error('message:read error:', error.message);
    }
  });


  /**
   * messages:get - Get message history for a ride
   * Data: { rideId, page, limit }
   * SECURITY: Only participants (passenger + accepted driver) can read chat
   */
  socket.on('messages:get', async ({ rideId, page = 1, limit = 50 }) => {
    try {
      if (!rideId) return;

      // Security: Validate user is a ride participant before returning messages
      const ride = await Ride.findById(rideId).select('passenger acceptedOffer');
      if (!ride) {
        socket.emit('error', { message: 'Ride not found' });
        return;
      }

      const isPassenger = ride.passenger.toString() === userId;
      if (!isPassenger) {
        const isAcceptedDriver = ride.acceptedOffer
          ? await Offer.exists({ _id: ride.acceptedOffer, driver: userId })
          : false;
        if (!isAcceptedDriver) {
          socket.emit('error', { message: 'Access denied: not a participant in this ride' });
          return;
        }
      }

      page = Math.max(1, Number.parseInt(page, 10) || 1);
      limit = Math.min(100, Math.max(1, Number.parseInt(limit, 10) || 50));
      const skip = (page - 1) * limit;

      const messages = await Message.find({ ride: rideId })
        .populate('sender', 'firstName lastName avatar')
        .sort({ createdAt: -1, _id: -1 })
        .skip(skip)
        .limit(limit);

      socket.emit('messages:list', {
        messages: messages.reverse(),
        rideId,
        page,
      });
    } catch (error) {
      logger.error('messages:get error:', error.message);
      socket.emit('error', { message: 'Failed to get messages' });
    }
  });

  /**
   * typing:start - User started typing
   * Data: { rideId }
   */
  socket.on('typing:start', ({ rideId }) => {
    if (typeof rideId !== 'string' || !socket.rooms.has(`ride_${rideId}`)) return;
    socket.to(`ride_${rideId}`).emit('typing:update', {
      userId,
      rideId,
      isTyping: true,
    });
  });

  /**
   * typing:stop - User stopped typing
   * Data: { rideId }
   */
  socket.on('typing:stop', ({ rideId }) => {
    if (typeof rideId !== 'string' || !socket.rooms.has(`ride_${rideId}`)) return;
    socket.to(`ride_${rideId}`).emit('typing:update', {
      userId,
      rideId,
      isTyping: false,
    });
  });
}

module.exports = registerChatHandlers;

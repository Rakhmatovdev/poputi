'use strict';

const { Server } = require('socket.io');
const { verifyToken } = require('../utils/generateToken');
const User = require('../models/User');
const { pilotAllows } = require('./pilot');
const logger = require('../utils/logger');
const registerSocketHandlers = require('../sockets/index');

let io;

function initSocket(server) {
  io = new Server(server, {
    cors: {
      origin: [
        process.env.CLIENT_URL || 'http://localhost:5173',
        ...(process.env.ADDITIONAL_CLIENT_ORIGINS || '').split(','),
      ].map((value) => value.trim()).filter(Boolean),
      methods: ['GET', 'POST'],
      credentials: true,
    },
    pingTimeout: 60000,
    pingInterval: 25000,
    transports: ['websocket', 'polling'],
  });

  // JWT Authentication middleware for Socket.io
  io.use(async (socket, next) => {
    try {
      const token =
        socket.handshake.auth?.token ||
        socket.handshake.headers?.authorization?.replace('Bearer ', '');

      if (!token) {
        return next(new Error('Authentication token required'));
      }

      const decoded = verifyToken(token, process.env.JWT_ACCESS_SECRET);
      if (!decoded) {
        return next(new Error('Invalid or expired token'));
      }

      const user = await User.findById(decoded.userId).select('isActive role phoneNumber');
      if (!user?.isActive || !pilotAllows(user.phoneNumber)) return next(new Error('Account is inactive'));
      socket.user = { ...decoded, role: user.role };
      logger.info(`Socket authenticated: user ${decoded.userId} (${decoded.role})`);
      next();
    } catch (error) {
      logger.error('Socket authentication error:', error.message);
      next(new Error('Authentication failed'));
    }
  });

  // Register all socket handlers
  io.on('connection', (socket) => {
    logger.info(`Socket connected: ${socket.id} - User: ${socket.user?.userId}`);
    registerSocketHandlers(socket, io);
  });

  logger.info('Socket.io server initialized');
  return io;
}

function getIO() {
  if (!io) {
    throw new Error('Socket.io not initialized. Call initSocket first.');
  }
  return io;
}

module.exports = { initSocket, getIO };

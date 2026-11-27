'use strict';

require('dotenv').config();
require('./src/monitoring');

const http = require('http');
const app = require('./src/app');
const { initSocket } = require('./src/config/socket');
const connectDB = require('./src/config/db');
const { requirePilotConfiguration } = require('./src/config/pilot');
const redisClient = require('./src/config/redis');
const logger = require('./src/utils/logger');

const PORT = process.env.PORT || 5000;

// Create HTTP server
const server = http.createServer(app);

// Initialize Socket.io
const io = initSocket(server);

// Make io accessible globally for services
app.set('io', io);

// Connect to MongoDB and start server
async function startServer() {
  try {
    requirePilotConfiguration();
    const connection = await connectDB();
    const topology = await connection.db.admin().command({ hello: 1 });
    if (!topology.setName && topology.msg !== 'isdbgrid') {
      throw new Error('Ride transactions require a MongoDB replica set or sharded cluster');
    }
    logger.info('MongoDB connected successfully');

    // Test Redis connection
    await redisClient.ping();
    logger.info('Redis connected successfully');

    server.listen(PORT, () => {
      logger.info(`Server running in ${process.env.NODE_ENV} mode on port ${PORT}`);
      logger.info(`Socket.io initialized`);
    });
  } catch (error) {
    logger.error('Failed to start server:', error);
    process.exit(1);
  }
}

// Graceful shutdown
process.on('SIGTERM', () => {
  logger.info('SIGTERM received, shutting down gracefully');
  server.close(() => {
    logger.info('Server closed');
    process.exit(0);
  });
});

process.on('SIGINT', () => {
  logger.info('SIGINT received, shutting down gracefully');
  server.close(() => {
    logger.info('Server closed');
    process.exit(0);
  });
});

process.on('unhandledRejection', (reason, promise) => {
  logger.error('Unhandled Rejection at:', promise, 'reason:', reason);
});

process.on('uncaughtException', (error) => {
  logger.error('Uncaught Exception:', error);
  process.exit(1);
});

startServer();

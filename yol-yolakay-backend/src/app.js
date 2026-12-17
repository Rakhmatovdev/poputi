'use strict';

require('dotenv').config();

const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');
const path = require('path');
const mongoose = require('mongoose');

const logger = require('./utils/logger');
const Sentry = require('./monitoring');
const errorHandler = require('./middlewares/errorHandler');
const { generalRateLimiter } = require('./middlewares/rateLimiter');
const redisClient = require('./config/redis');

// Route imports
const authRoutes = require('./routes/auth.routes');
const userRoutes = require('./routes/user.routes');
const driverRoutes = require('./routes/driver.routes');
const rideRoutes = require('./routes/ride.routes');
const offerRoutes = require('./routes/offer.routes');
const notificationRoutes = require('./routes/notification.routes');
const adminRoutes = require('./routes/admin.routes');
const driverTripRoutes = require('./routes/driverTrip.routes');
const geocodingRoutes = require('./routes/geocoding.routes');

const app = express();

// Trust first proxy (Nginx, Heroku, etc.) for correct IP in rate limiting
app.set('trust proxy', 1);

// ========== Security Middleware ==========
app.use(
  helmet({
    crossOriginResourcePolicy: { policy: 'cross-origin' }, // Allow static file serving
  })
);

// CORS
app.use(
  cors({
    origin: (origin, callback) => {
      const allowedOrigins = [
        process.env.CLIENT_URL || 'http://localhost:5173',
        ...(process.env.ADDITIONAL_CLIENT_ORIGINS || '').split(','),
      ].map((value) => value.trim()).filter(Boolean);

      // Allow requests with no origin (mobile apps, Postman, etc.)
      if (!origin) return callback(null, true);

      if (allowedOrigins.includes(origin)) {
        callback(null, true);
      } else if (process.env.NODE_ENV === 'development') {
        callback(null, true); // Allow all in development
      } else {
        callback(new Error(`CORS blocked: ${origin}`));
      }
    },
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization', 'x-refresh-token'],
  })
);

// ========== Request Parsing ==========
// Limit to 1mb for JSON to prevent DoS. File uploads use multer (separate limit).
app.use(express.json({ limit: '1mb' }));
app.use(express.urlencoded({ extended: true, limit: '1mb' }));

// ========== Logging ==========
if (process.env.NODE_ENV !== 'test') {
  app.use(
    morgan(':method :status :response-time ms', {
      stream: {
        write: (message) => logger.http(message.trim()),
      },
    })
  );
}

// ========== Static Files ==========
app.use(
  '/uploads',
  express.static(path.join(process.cwd(), 'uploads'), {
    maxAge: '7d',
    immutable: true,
  })
);

// ========== Rate Limiting ==========
app.use('/api', generalRateLimiter);

// ========== Health Check ==========
app.get('/api/health', (req, res) => {
  res.status(200).json({
    success: true,
    status: 'ok',
    timestamp: new Date().toISOString(),
    environment: process.env.NODE_ENV,
    version: process.env.npm_package_version || '1.0.0',
  });
});

async function checkDependency(connected, ping) {
  if (!connected) return false;
  let timeout;
  try {
    return await Promise.race([
      ping().then(() => true),
      new Promise((resolve) => { timeout = setTimeout(() => resolve(false), 1000); }),
    ]);
  } catch {
    return false;
  } finally {
    clearTimeout(timeout);
  }
}

app.get('/api/ready', async (req, res) => {
  const [mongodb, redis] = await Promise.all([
    checkDependency(mongoose.connection.readyState === 1, () => mongoose.connection.db.command({ ping: 1 })),
    checkDependency(redisClient.status === 'ready', () => redisClient.ping()),
  ]);
  const ready = mongodb && redis;
  res.set('Cache-Control', 'no-store');
  res.status(ready ? 200 : 503).json({ success: ready, checks: { mongodb, redis } });
});

// ========== API Routes ==========
app.use('/api/auth', authRoutes);
app.use('/api/users', userRoutes);
app.use('/api/drivers', driverRoutes);
app.use('/api/rides', rideRoutes);
app.use('/api/offers', offerRoutes);
app.use('/api/notifications', notificationRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api/driver-trips', driverTripRoutes);
app.use('/api/geocoding', geocodingRoutes);

// ========== 404 Handler ==========
app.use((req, res) => {
  res.status(404).json({
    success: false,
    message: `Route not found: ${req.method} ${req.originalUrl}`,
  });
});

// ========== Global Error Handler ==========
if (process.env.SENTRY_DSN) Sentry.setupExpressErrorHandler(app);
app.use(errorHandler);

module.exports = app;

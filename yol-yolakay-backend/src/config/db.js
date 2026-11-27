'use strict';

const dns = require('dns');
const mongoose = require('mongoose');
const logger = require('../utils/logger');

const MAX_RETRIES = 5;
const RETRY_INTERVAL_MS = 5000;

let retryCount = 0;
let listenersRegistered = false;
let dnsConfigured = false;

function configureDnsServers() {
  if (dnsConfigured) return;
  dnsConfigured = true;

  const servers = process.env.MONGO_DNS_SERVERS?.split(',').map((server) => server.trim()).filter(Boolean);
  if (servers?.length) {
    dns.setServers(servers);
    logger.info(`MongoDB DNS servers configured: ${servers.join(', ')}`);
  }
}

function describeMongoError(error) {
  if (error?.message?.includes('querySrv')) {
    return `${error.message}. Check MONGO_DNS_SERVERS, the MongoDB Atlas SRV host, network/DNS access, and Atlas IP access list.`;
  }

  return error?.message || 'Unknown MongoDB connection error';
}

function registerConnectionListeners() {
  if (listenersRegistered) return;
  listenersRegistered = true;

  mongoose.connection.on('connected', () => {
    logger.info('Mongoose connected to MongoDB');
    retryCount = 0;
  });

  mongoose.connection.on('error', (err) => {
    logger.error('Mongoose connection error:', describeMongoError(err));
  });

  mongoose.connection.on('disconnected', () => {
    logger.warn('Mongoose disconnected from MongoDB');
  });
}

async function connectDB() {
  const uri = process.env.MONGO_URI || 'mongodb://localhost:27017/yol_yolakay';

  const options = {
    serverSelectionTimeoutMS: 5000,
    socketTimeoutMS: 45000,
    maxPoolSize: 10,
    minPoolSize: 2,
    heartbeatFrequencyMS: 10000,
  };

  configureDnsServers();
  registerConnectionListeners();

  try {
    await mongoose.connect(uri, options);
    return mongoose.connection;
  } catch (error) {
    logger.error('Initial MongoDB connection failed:', describeMongoError(error));
    if (retryCount < MAX_RETRIES) {
      retryCount++;
      logger.info(`Retrying connection in ${RETRY_INTERVAL_MS / 1000}s... (${retryCount}/${MAX_RETRIES})`);
      await new Promise((resolve) => setTimeout(resolve, RETRY_INTERVAL_MS));
      return connectDB();
    }

    throw new Error('Could not connect to MongoDB after maximum retries', { cause: error });
  }
}

module.exports = connectDB;

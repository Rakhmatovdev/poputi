process.env.NODE_ENV = 'test';
'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const mongoose = require('mongoose');
const DriverTrip = require('../src/models/DriverTrip');

test('driver trip model applies safe defaults', () => {
  const trip = new DriverTrip({
    driver: new mongoose.Types.ObjectId(),
    originCity: 'Toshkent',
    destinationCity: 'Samarqand',
    departureTime: new Date(Date.now() + 3600000),
    availableSeats: 3,
    pricePerSeat: 55000,
  });

  assert.equal(trip.validateSync(), undefined);
  assert.equal(trip.status, 'scheduled');
  assert.equal(trip.exactAddressAvailable, false);
});

test('driver trip model rejects invalid capacity and price', () => {
  const trip = new DriverTrip({
    driver: new mongoose.Types.ObjectId(),
    originCity: 'Toshkent',
    destinationCity: 'Samarqand',
    departureTime: new Date(Date.now() + 3600000),
    availableSeats: 9,
    pricePerSeat: 0,
  });

  const validationError = trip.validateSync();
  assert.ok(validationError?.errors.availableSeats);
  assert.ok(validationError?.errors.pricePerSeat);
});
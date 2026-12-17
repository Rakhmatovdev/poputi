process.env.NODE_ENV = 'test';
'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const mongoose = require('mongoose');
const Ride = require('../src/models/Ride');
const DriverProfile = require('../src/models/DriverProfile');
const rideController = require('../src/controllers/ride.controller');
const { toRidePreview } = require('../src/services/ridePreview');

test('ride model supports parcel delivery, scheduledAt, and shareToken defaults', () => {
  const ride = new Ride({
    passenger: new mongoose.Types.ObjectId(),
    startPoint: { address: 'Toshkent markazi', location: { coordinates: [69.2405, 41.3111] } },
    endPoint: { address: 'Samarqand markazi', location: { coordinates: [66.9597, 39.6542] } },
    originCity: 'Toshkent',
    destinationCity: 'Samarqand',
    proposedPrice: 60000,
    rideType: 'parcel',
    scheduledAt: new Date(Date.now() + 7200000),
    parcelDetails: {
      weightKg: 3.5,
      description: 'Hujjatlar',
      receiverPhone: '+998901112233',
    },
    shareToken: 'abc123def456',
  });

  assert.equal(ride.validateSync(), undefined);
  assert.equal(ride.rideType, 'parcel');
  assert.equal(ride.parcelDetails.weightKg, 3.5);
  assert.equal(ride.shareToken, 'abc123def456');
});

test('toRidePreview exposes parcel summary without leaking receiverPhone before acceptance', () => {
  const preview = toRidePreview({
    _id: new mongoose.Types.ObjectId(),
    originCity: 'Toshkent',
    destinationCity: 'Samarqand',
    startPoint: { address: 'Toshkent, Chilonzor 9' },
    endPoint: { address: 'Samarqand, Registon' },
    proposedPrice: 50000,
    dropoffType: 'city_center',
    passengerCount: 1,
    amenities: { ac: true },
    rideType: 'parcel',
    parcelDetails: {
      weightKg: 2,
      description: 'Kichik quti',
      receiverPhone: '+998901112233',
    },
    status: 'pending',
    scheduledAt: null,
    createdAt: new Date(),
    updatedAt: new Date(),
  });

  assert.equal(preview.rideType, 'parcel');
  assert.deepEqual(preview.parcelDetails, { weightKg: 2, description: 'Kichik quti' });
  assert.equal(preview.parcelDetails.receiverPhone, undefined);
});

test('getPublicTrackByToken resolves driver currentLocation from DriverProfile', async (t) => {
  const driverId = new mongoose.Types.ObjectId();
  const mockRide = {
    status: 'in_progress',
    rideType: 'passenger',
    scheduledAt: null,
    originCity: 'Toshkent',
    destinationCity: 'Samarqand',
    startPoint: { address: 'Toshkent', location: { coordinates: [69.24, 41.31] } },
    endPoint: { address: 'Samarqand', location: { coordinates: [66.96, 39.65] } },
    updatedAt: new Date(),
    acceptedOffer: {
      driver: { _id: driverId, firstName: 'Ali', isOnline: true },
      carInfo: { brand: 'Cobalt', color: 'Oq', number: '01A777AA' },
    },
  };

  t.mock.method(Ride, 'findOne', () => ({
    populate: () => ({
      lean: async () => mockRide,
    }),
  }));

  t.mock.method(DriverProfile, 'findOne', () => ({
    select: () => ({
      lean: async () => ({
        currentLocation: { type: 'Point', coordinates: [68.5, 40.5] },
      }),
    }),
  }));

  let payload = null;
  const res = {
    status() { return this; },
    json(body) { payload = body; return this; },
  };

  await rideController.getPublicTrackByToken({ params: { token: 'token123' } }, res, (err) => {
    throw err;
  });

  assert.equal(payload.success, true);
  assert.deepEqual(payload.data.track.driver.currentLocation, {
    type: 'Point',
    coordinates: [68.5, 40.5],
  });
});

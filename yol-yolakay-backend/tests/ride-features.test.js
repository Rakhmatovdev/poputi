process.env.NODE_ENV = 'test';
'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const mongoose = require('mongoose');
const Ride = require('../src/models/Ride');
const Offer = require('../src/models/Offer');
const DriverTrip = require('../src/models/DriverTrip');
const DriverProfile = require('../src/models/DriverProfile');
const rideController = require('../src/controllers/ride.controller');
const driverTripController = require('../src/controllers/driverTrip.controller');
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

test('ride model persists reviewComment and rejects excessive length', () => {
  const validRide = new Ride({
    passenger: new mongoose.Types.ObjectId(),
    startPoint: { address: 'Toshkent', location: { coordinates: [69.24, 41.31] } },
    endPoint: { address: 'Samarqand', location: { coordinates: [66.96, 39.65] } },
    proposedPrice: 55000,
    passengerRating: 5,
    reviewComment: 'Toza mashina, vaqtida keldi',
  });
  assert.equal(validRide.validateSync(), undefined);
  assert.equal(validRide.reviewComment, 'Toza mashina, vaqtida keldi');

  validRide.reviewComment = 'a'.repeat(405);
  assert.ok(validRide.validateSync()?.errors.reviewComment);
});

test('getTripBookings filters out cancelled rides and returns active passenger bookings', async (t) => {
  const driverId = new mongoose.Types.ObjectId();
  const tripId = new mongoose.Types.ObjectId();

  t.mock.method(DriverTrip, 'findOne', () => ({
    lean: async () => ({ _id: tripId, driver: driverId, status: 'full' }),
  }));

  t.mock.method(Offer, 'find', () => ({
    populate: () => ({
      sort: () => ({
        lean: async () => [
          {
            _id: new mongoose.Types.ObjectId(),
            offeredPrice: 120000,
            availableSeats: 2,
            ride: { _id: 'r1', status: 'accepted', passenger: { firstName: 'Aziz' } },
          },
          {
            _id: new mongoose.Types.ObjectId(),
            offeredPrice: 60000,
            availableSeats: 1,
            ride: { _id: 'r2', status: 'cancelled', passenger: { firstName: 'Bek' } },
          },
        ],
      }),
    }),
  }));

  let payload = null;
  const res = {
    status() { return this; },
    json(body) { payload = body; return this; },
  };

  await driverTripController.getTripBookings(
    { params: { id: tripId }, user: { _id: driverId } },
    res,
    (err) => { throw err; }
  );

  assert.equal(payload.success, true);
  assert.equal(payload.data.bookings.length, 1);
  assert.equal(payload.data.bookings[0].ride._id, 'r1');
});

test('completeTrip blocks completion when an assigned passenger ride is still active', async (t) => {
  const driverId = new mongoose.Types.ObjectId();
  const tripId = new mongoose.Types.ObjectId();

  t.mock.method(DriverTrip, 'findOne', async () => ({
    _id: tripId,
    driver: driverId,
    status: 'full',
    save: async () => {},
  }));
  t.mock.method(Offer, 'find', () => ({
    distinct: async () => ['offer1'],
  }));
  t.mock.method(Ride, 'exists', async () => true);

  let statusCode = null;
  let body = null;
  const res = {
    status(code) { statusCode = code; return this; },
    json(payload) { body = payload; return this; },
  };

  await driverTripController.completeTrip(
    { params: { id: tripId }, user: { _id: driverId } },
    res,
    (err) => { throw err; }
  );

  assert.equal(statusCode, 409);
  assert.equal(body.success, false);
});

test('Offer counterOffer, Message rich types, User safety fields, and DriverProfile expiry validate cleanly', () => {
  const Message = require('../src/models/Message');
  const User = require('../src/models/User');

  const offer = new Offer({
    ride: new mongoose.Types.ObjectId(),
    driver: new mongoose.Types.ObjectId(),
    offeredPrice: 70000,
    availableSeats: 2,
    counterOffer: {
      price: 60000,
      message: '60 mingga kelishamizmi?',
      proposedBy: 'passenger',
      status: 'pending',
    },
  });
  assert.equal(offer.validateSync(), undefined);
  assert.equal(offer.counterOffer.price, 60000);

  const locMsg = new Message({
    ride: new mongoose.Types.ObjectId(),
    sender: new mongoose.Types.ObjectId(),
    receiver: new mongoose.Types.ObjectId(),
    text: 'Mening joylashuvim',
    type: 'location',
    location: { lat: 41.3111, lng: 69.2405, label: 'Toshkent' },
  });
  assert.equal(locMsg.validateSync(), undefined);

  const user = new User({
    phoneNumber: '+998901234567',
    gender: 'female',
    emergencyContacts: [{ name: 'Akam', phoneNumber: '+998907654321' }],
    autoShareSos: true,
    blockedUsers: [new mongoose.Types.ObjectId()],
  });
  assert.equal(user.validateSync(), undefined);

  const profile = new DriverProfile({
    user: new mongoose.Types.ObjectId(),
    carBrand: 'Cobalt',
    carColor: 'Oq',
    carNumber: '01A777AA',
    carYear: 2023,
    totalSeats: 4,
    licenseExpiry: new Date('2027-01-01'),
    insuranceExpiry: new Date('2026-12-25'),
    inspectionExpiry: new Date('2027-06-01'),
  });
  assert.equal(profile.validateSync(), undefined);
});

test('getPriceEstimate computes distance-based price range when no history exists', async (t) => {
  t.mock.method(Ride, 'find', () => ({
    select: () => ({
      sort: () => ({
        limit: () => ({
          lean: async () => [],
        }),
      }),
    }),
  }));

  let body = null;
  const res = {
    status() { return this; },
    json(payload) { body = payload; return this; },
  };

  await rideController.getPriceEstimate(
    {
      query: {
        originCity: 'Toshkent',
        destinationCity: 'Samarqand',
        originLat: '41.3111',
        originLng: '69.2405',
        destLat: '39.6542',
        destLng: '66.9597',
        dropoffType: 'city_center',
        passengerCount: '2',
      },
    },
    res,
    (err) => { throw err; }
  );

  assert.equal(body.success, true);
  assert.ok(body.data.estimate.distanceKm > 200);
  assert.ok(body.data.estimate.estimatedMin <= body.data.estimate.recommendedPrice);
  assert.ok(body.data.estimate.recommendedPrice <= body.data.estimate.estimatedMax);
});

test('geocoding falls back to OpenStreetMap Nominatim when DGIS_API_KEY is absent and caches results', async (t) => {
  const { geocode, clearGeocodeCache } = require('../src/services/geocoding');
  const prevKey = process.env.DGIS_API_KEY;
  delete process.env.DGIS_API_KEY;
  clearGeocodeCache();

  let fetchCount = 0;
  t.mock.method(globalThis, 'fetch', async () => {
    fetchCount += 1;
    return {
      ok: true,
      async json() {
        return [{ display_name: 'Chilonzor, Toshkent', lat: '41.277', lon: '69.206' }];
      },
    };
  });

  try {
    const first = await geocode({ q: 'Chilonzor, O‘zbekiston' });
    const second = await geocode({ q: 'Chilonzor, O‘zbekiston' });
    assert.equal(first.length, 1);
    assert.deepEqual(first[0], { address: 'Chilonzor, Toshkent', coords: { lat: 41.277, lng: 69.206 } });
    assert.deepEqual(second, first);
    assert.equal(fetchCount, 1);
  } finally {
    clearGeocodeCache();
    if (prevKey !== undefined) process.env.DGIS_API_KEY = prevKey;
  }
});

test('getActiveRide attaches driverLocation from DriverProfile when ride is in_progress', async (t) => {
  const driverId = new mongoose.Types.ObjectId();
  const mockRideDoc = {
    status: 'in_progress',
    acceptedOffer: { driver: { _id: driverId, firstName: 'Aziz' } },
    toObject() {
      return {
        status: this.status,
        acceptedOffer: this.acceptedOffer,
      };
    },
  };

  t.mock.method(Ride, 'findOne', () => ({
    populate: () => ({
      populate: async () => mockRideDoc,
    }),
  }));
  t.mock.method(DriverProfile, 'findOne', () => ({
    select: () => ({
      lean: async () => ({ currentLocation: { type: 'Point', coordinates: [69.2405, 41.3111] } }),
    }),
  }));

  let payload = null;
  const res = {
    status() { return this; },
    json(body) { payload = body; return this; },
  };

  await rideController.getActiveRide({ user: { _id: new mongoose.Types.ObjectId() } }, res, (err) => {
    throw err;
  });

  assert.equal(payload.success, true);
  assert.deepEqual(payload.data.ride.driverLocation, {
    type: 'Point',
    coordinates: [69.2405, 41.3111],
  });
});

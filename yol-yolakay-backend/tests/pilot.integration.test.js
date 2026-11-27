'use strict';

const assert = require('node:assert/strict');
const { once } = require('node:events');
const { test } = require('node:test');
const mongoose = require('mongoose');
const { randomUUID } = require('node:crypto');
const { io: connectSocket } = require('socket.io-client');

const mongoUri = process.env.MONGO_TEST_URI;
process.env.NODE_ENV = 'test';
process.env.REDIS_URL = 'memory://';
process.env.PILOT_MODE = 'false';
process.env.OTP_MOCK = 'true';
process.env.SENTRY_DSN = '';
process.env.FCM_PROJECT_ID = '';
process.env.JWT_ACCESS_SECRET = 'pilot-integration-access';
process.env.JWT_REFRESH_SECRET = 'pilot-integration-refresh';

const app = require('../src/app');
const User = require('../src/models/User');
const Ride = require('../src/models/Ride');
const DriverProfile = require('../src/models/DriverProfile');
const DriverTrip = require('../src/models/DriverTrip');
const Offer = require('../src/models/Offer');
const AuditLog = require('../src/models/AuditLog');
const PushDevice = require('../src/models/PushDevice');
const { generateAccessToken } = require('../src/utils/generateToken');
const { initSocket } = require('../src/config/socket');

const phone = (suffix) => `+99890000000${suffix}`;
const requestPayload = {
  startPoint: { address: 'Toshkent', location: { coordinates: [69.24, 41.31] } },
  endPoint: { address: 'Samarqand', location: { coordinates: [66.96, 39.65] } },
  originCity: 'Toshkent',
  destinationCity: 'Samarqand',
};

function client(server) {
  const httpFetch = globalThis.fetch;
  const base = `http://127.0.0.1:${server.address().port}/api`;
  return async (path, { method = 'GET', token, body } = {}) => {
    const response = await httpFetch(base + path, {
      method,
      headers: {
        ...(token && { Authorization: `Bearer ${token}` }),
        ...(body !== undefined && { 'Content-Type': 'application/json' }),
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    return { status: response.status, ...await response.json() };
  };
}

test('Eskiz rejection returns a retryable error without issuing an OTP', async (t) => {
  const server = app.listen(0, '127.0.0.1');
  t.after(() => new Promise((resolve) => server.close(resolve)));
  await once(server, 'listening');
  const request = client(server);
  t.mock.method(globalThis, 'fetch', async () => new Response(JSON.stringify({ status: 'error' }), { status: 200 }));
  process.env.OTP_MOCK = 'false';
  process.env.ESKIZ_EMAIL = '';
  process.env.ESKIZ_PASSWORD = '';
  process.env.ESKIZ_TOKEN = 'test-token';
  t.after(() => { process.env.OTP_MOCK = 'true'; });
  const failed = await request('/auth/send-otp', { method: 'POST', body: { phoneNumber: phone(8) } });
  assert.equal(failed.status, 503);
  assert.equal(failed.data, undefined);
  const retry = await request('/auth/send-otp', { method: 'POST', body: { phoneNumber: phone(8) } });
  assert.equal(retry.status, 503);
});

test('five wrong codes invalidate an OTP across sessions', async () => {
  const { saveOTP, verifyOTP } = require('../src/services/otpService');
  await saveOTP(phone(9), '1234');
  await Promise.all(Array.from({ length: 5 }, async () => assert.equal(await verifyOTP(phone(9), '4321'), false)));
  assert.equal(await verifyOTP(phone(9), '1234'), false);
});

test('pilot REST flow with a MongoDB replica set', { skip: !mongoUri, timeout: 30000 }, async (t) => {
  const dbName = `yol_pilot_test_${randomUUID().replaceAll('-', '')}`;
  await mongoose.connect(mongoUri, { dbName, serverSelectionTimeoutMS: 5000 });
  t.after(async () => {
    await mongoose.connection.dropDatabase();
    await mongoose.disconnect();
  });
  await Promise.all(Object.values(mongoose.models).map((model) => model.init()));
  const server = app.listen(0, '127.0.0.1');
  const io = initSocket(server);
  app.set('io', io);
  t.after(() => new Promise((resolve) => io.close(resolve)));
  await once(server, 'listening');
  const request = client(server);

  async function socketFor(token) {
    const socket = connectSocket(`http://127.0.0.1:${server.address().port}`, {
      auth: { token }, reconnection: false, transports: ['websocket'],
    });
    const connected = once(socket, 'connect', { signal: AbortSignal.timeout(4000) });
    t.after(() => socket.disconnect());
    await connected;
    return socket;
  }

  const signIn = async (phoneNumber) => {
    const sent = await request('/auth/send-otp', { method: 'POST', body: { phoneNumber } });
    assert.equal(sent.status, 200, sent.message);
    const body = { phoneNumber, otp: sent.data.otp };
    const verified = await Promise.all([
      request('/auth/verify-otp', { method: 'POST', body }),
      request('/auth/verify-otp', { method: 'POST', body }),
    ]);
    assert.equal(verified.filter((response) => response.status === 200).length, 1);
    return verified.find((response) => response.status === 200).data;
  };
  const passenger = await signIn(phone(1));
  const otherPassenger = await signIn(phone(2));
  await t.test('geocoder returns normalized locations and surfaces provider failures', async (t) => {
    process.env.DGIS_API_KEY = 'test-2gis-key';
    t.after(() => { delete process.env.DGIS_API_KEY; });
    t.mock.method(globalThis, 'fetch', async (url) => {
      assert.equal(url.hostname, 'catalog.api.2gis.com');
      assert.equal(url.searchParams.get('key'), 'test-2gis-key');
      if (url.searchParams.has('lat')) return new Response('{}', { status: 503 });
      return Response.json({
        meta: { code: 200 },
        result: { items: [{ full_address_name: 'Toshkent', point: { lat: 41.31, lon: 69.24 } }] },
      });
    });
    const found = await request('/geocoding/search?q=Toshkent', { token: passenger.accessToken });
    assert.deepEqual(found.data.places, [{ address: 'Toshkent', coords: { lat: 41.31, lng: 69.24 } }]);
    const unavailable = await request('/geocoding/reverse?lat=41.31&lng=69.24', { token: passenger.accessToken });
    assert.equal(unavailable.status, 503);
  });

  async function createDriver(suffix) {
    const user = await User.create({ phoneNumber: phone(suffix), role: 'driver', firstName: 'Driver' });
    await DriverProfile.create({
      user: user._id, isApproved: true, totalSeats: 4,
      carBrand: 'Chevrolet', carColor: 'White', carNumber: `01A12${suffix}BC`, carYear: 2024,
    });
    const trip = await DriverTrip.create({
      driver: user._id, originCity: 'Toshkent', destinationCity: 'Samarqand',
      departureTime: new Date(Date.now() + 3600000), availableSeats: 1, pricePerSeat: 60000,
    });
    return { trip, token: generateAccessToken({ userId: String(user._id), role: 'driver' }) };
  }
  const driver = await createDriver(3);
  const otherDriver = await createDriver(4);
  const admin = await User.create({ phoneNumber: phone(5), role: 'admin' });
  const adminToken = generateAccessToken({ userId: String(admin._id), role: 'admin' });

  const mutate = (path, token, method = 'PATCH', body) => request(path, { token, method, body });
  const makeRide = async (token) => {
    const response = await mutate('/rides', token, 'POST', requestPayload);
    assert.equal(response.status, 201, response.message);
    return response.data.ride._id;
  };
  const makeOffer = async (rideId, { token, trip }) => {
    const response = await mutate('/offers', token, 'POST', { rideId, driverTripId: trip._id, offeredPrice: 60000 });
    assert.equal(response.status, 201, response.message);
    return response.data.offer._id;
  };
  const accept = (id, token) => mutate(`/offers/${id}/accept`, token);

  const first = await makeRide(passenger.accessToken);
  const offer = await makeOffer(first, driver);
  const competingOffer = await makeOffer(first, otherDriver);
  assert.equal((await accept(offer, otherPassenger.accessToken)).status, 403);
  const simultaneous = await Promise.all([
    accept(offer, passenger.accessToken),
    accept(competingOffer, passenger.accessToken),
  ]);
  assert.deepEqual(simultaneous.map((response) => response.status).sort(), [200, 409]);
  const winningOffer = simultaneous.find((response) => response.status === 200).data.offer._id;
  const assigned = winningOffer === offer ? driver : otherDriver;
  const unassigned = winningOffer === offer ? otherDriver : driver;
  assert.equal((await accept(winningOffer, passenger.accessToken)).status, 200);
  assert.equal((await Offer.countDocuments({ ride: first, status: 'accepted' })), 1);
  assert.equal((await DriverTrip.findById(assigned.trip._id)).availableSeats, 0);
  assert.equal((await DriverTrip.findById(unassigned.trip._id)).availableSeats, 1);

  const sos = await mutate(`/rides/${first}/sos`, passenger.accessToken, 'POST', { location: { lat: 41, lng: 69 } });
  assert.equal(sos.status, 200, sos.message);
  assert.equal((await mutate(`/rides/${first}/sos`, unassigned.token, 'POST', {})).status, 403);
  assert.equal((await request('/admin/sos', { token: adminToken })).data.requests.length, 1);
  assert.equal((await mutate(`/admin/sos/${sos.data.request._id}/review`, adminToken)).status, 200);
  assert.ok((await request(`/rides/${first}/sos`, { token: passenger.accessToken })).data.request.reviewedAt);

  const cancellation = await mutate(`/rides/${first}/cancel`, passenger.accessToken);
  assert.equal(cancellation.status, 200);
  assert.equal((await mutate(`/rides/${first}/cancel`, passenger.accessToken)).status, 200);
  const restored = await DriverTrip.findById(assigned.trip._id);
  assert.equal(restored.availableSeats, 1);
  assert.equal(restored.status, 'scheduled');

  const second = await makeRide(passenger.accessToken);
  const third = await makeRide(otherPassenger.accessToken);
  const [secondOffer, thirdOffer] = await Promise.all([makeOffer(second, assigned), makeOffer(third, assigned)]);
  const capacity = await Promise.all([
    accept(secondOffer, passenger.accessToken),
    accept(thirdOffer, otherPassenger.accessToken),
  ]);
  assert.deepEqual(capacity.map((response) => response.status).sort(), [200, 409]);
  const [winner] = capacity.filter((response) => response.status === 200);
  const activeId = winner.data.ride._id;
  const activePassenger = activeId === second ? passenger : otherPassenger;
  const rejectedRide = await Ride.findById(activeId === second ? third : second);
  assert.equal(rejectedRide.status, 'offered');
  assert.equal((await DriverTrip.findById(assigned.trip._id)).availableSeats, 0);
  assert.equal((await mutate(`/rides/${activeId}/cash-payment`, assigned.token)).status, 409);
  const passengerSocket = await socketFor(activePassenger.accessToken);
  const assignedSocket = await socketFor(assigned.token);
  const unassignedSocket = await socketFor(unassigned.token);
  const joined = once(passengerSocket, 'ride:joined', { signal: AbortSignal.timeout(4000) });
  passengerSocket.emit('ride:join', { rideId: activeId });
  await joined;
  const denied = new Promise((resolve) => unassignedSocket.once('error', resolve));
  unassignedSocket.emit('ride:status:update', { rideId: activeId, status: 'completed' });
  assert.equal((await denied).message, 'Access denied');
  const liveStatus = once(passengerSocket, 'ride:status_updated', { signal: AbortSignal.timeout(4000) });
  assignedSocket.emit('ride:status:update', { rideId: activeId, status: 'in_progress' });
  assert.equal((await liveStatus)[0].status, 'in_progress');
  assert.equal((await mutate(`/rides/${activeId}/complete`, assigned.token)).status, 200);
  assert.equal((await mutate(`/rides/${activeId}/complete`, assigned.token)).status, 200);
  const accepted = await Offer.findById(winner.data.offer._id);
  assert.equal((await DriverProfile.findOne({ user: accepted.driver })).totalRides, 1);
  assert.equal((await mutate(`/rides/${activeId}/cash-payment`, activePassenger.accessToken)).status, 403);
  const payment = await mutate(`/rides/${activeId}/cash-payment`, assigned.token);
  assert.equal(payment.status, 200, payment.message);
  assert.equal(payment.data.payment.amount, 60000);
  assert.deepEqual((await mutate(`/rides/${activeId}/cash-payment`, assigned.token)).data.payment, payment.data.payment);
  assert.equal((await AuditLog.countDocuments({ action: 'ride.cash_received', entityId: activeId })), 1);
  const metrics = await request('/admin/stats/pilot', { token: adminToken });
  assert.equal(metrics.status, 200, metrics.message);
  assert.equal(metrics.data.weeks[0].accepted, 2);
  assert.equal(metrics.data.weeks[0].completed, 1);
  const history = await request('/rides/history', { token: activePassenger.accessToken });
  assert.equal(history.data.find((ride) => ride._id === activeId).cashPayment.amount, 60000);
  const completedHistory = await request('/rides/history?status=completed&limit=1', { token: activePassenger.accessToken });
  assert.deepEqual(completedHistory.data.map((ride) => ride._id), [activeId]);
  assert.equal(completedHistory.pagination.total, 1);
  const cancelledHistory = await request('/rides/history?status=cancelled&limit=1', { token: passenger.accessToken });
  assert.deepEqual(cancelledHistory.data.map((ride) => ride._id), [first]);
  assert.equal(cancelledHistory.pagination.total, 1);
  assert.equal((await request('/rides/history?status=pending', { token: passenger.accessToken })).status, 400);

  const pushToken = 'android-test-push-token-123456';
  assert.equal((await mutate('/users/me/push-device', activePassenger.accessToken, 'PUT', { token: pushToken })).status, 200);
  assert.ok(await PushDevice.exists({ _id: pushToken }));
  const disconnected = once(passengerSocket, 'disconnect', { signal: AbortSignal.timeout(4000) });
  assert.equal((await mutate('/users/me', activePassenger.accessToken, 'DELETE')).status, 200);
  await disconnected;
  assert.equal(await PushDevice.exists({ _id: pushToken }), null);
  assert.equal((await request('/users/me', { token: activePassenger.accessToken })).status, 403);
  assert.equal((await mutate('/auth/refresh-token', null, 'POST', { refreshToken: activePassenger.refreshToken })).status, 401);
  assert.equal((await AuditLog.countDocuments({ action: 'user.self_delete', entityId: activePassenger.user._id })), 1);

  const remainingPassenger = activePassenger === passenger ? otherPassenger : passenger;
  assert.equal((await mutate('/users/me/push-device', remainingPassenger.accessToken, 'PUT', { token: pushToken })).status, 200);
  const logout = await mutate('/auth/logout', remainingPassenger.accessToken, 'POST', {
    refreshToken: remainingPassenger.refreshToken, pushToken,
  });
  assert.equal(logout.status, 200);
  assert.equal(await PushDevice.exists({ _id: pushToken }), null);
});

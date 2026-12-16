'use strict';

const assert = require('node:assert/strict');
const { once } = require('node:events');
const { after, test } = require('node:test');
const mongoose = require('mongoose');
const { randomUUID } = require('node:crypto');
const { io: connectSocket } = require('socket.io-client');

const mongoUri = process.env.MONGO_TEST_URI;
process.env.NODE_ENV = 'test';
process.env.REDIS_URL = process.env.REDIS_TEST_URL || 'memory://';
process.env.REDIS_OPTIONAL = 'false';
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
const Notification = require('../src/models/Notification');
const PushDevice = require('../src/models/PushDevice');
const { generateAccessToken } = require('../src/utils/generateToken');
const { initSocket } = require('../src/config/socket');
const redisClient = require('../src/config/redis');

if (process.env.REDIS_TEST_URL) after(() => redisClient.disconnect());

const phone = (suffix) => `+99890000000${suffix}`;
const requestPayload = {
  startPoint: { address: 'Toshkent, NamunaMahalla 10', location: { coordinates: [69.24, 41.31] } },
  endPoint: { address: 'Samarqand, TestKocha 14', location: { coordinates: [66.96, 39.65] } },
  originCity: 'Toshkent',
  destinationCity: 'Samarqand',
  notes: 'A private pickup note',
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
    return { ...await response.json(), status: response.status };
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

test('liveness remains available when MongoDB is disconnected', async (t) => {
  const server = app.listen(0, '127.0.0.1');
  t.after(() => new Promise((resolve) => server.close(resolve)));
  await once(server, 'listening');
  const request = client(server);
  assert.equal((await request('/health')).status, 200);
  const readiness = await request('/ready');
  assert.equal(readiness.status, 503);
  assert.equal(readiness.checks.mongodb, false);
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
  const readiness = await request('/ready');
  assert.equal(readiness.status, 200);
  assert.deepEqual(readiness.checks, { mongodb: true, redis: true });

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
  await t.test('notification pages, unread count and socket updates agree across sessions', async () => {
    const token = otherPassenger.accessToken;
    const recipient = otherPassenger.user._id;
    const createdAt = new Date();
    await Notification.insertMany(Array.from({ length: 22 }, (_, index) => ({
      recipient, type: 'system', title: `Notice ${index}`, body: 'Pilot test notification', createdAt,
    })));

    const first = await request('/notifications?unread=true', { token });
    const last = await request('/notifications?page=2&unread=true', { token });
    assert.equal(first.status, 200);
    assert.equal(first.data.length, 20);
    assert.equal(first.pagination.hasNextPage, true);
    assert.equal(last.status, 200);
    assert.equal(last.pagination.hasNextPage, false);
    assert.equal(last.data.length, 2);
    assert.equal(new Set([...first.data, ...last.data].map(({ _id }) => _id)).size, 22);
    assert.equal((await request('/notifications/unread-count', { token })).data.unreadCount, 22);

    const path = `/notifications/${last.data[0]._id}/read`;
    assert.equal((await request(path, { token: passenger.accessToken, method: 'PATCH' })).status, 404);

    const socket = await socketFor(token);
    const changed = once(socket, 'notification:updated', { signal: AbortSignal.timeout(4000) });
    const read = await request(path, { token, method: 'PATCH' });
    assert.equal(read.status, 200);
    assert.equal(read.data.notification.isRead, true);
    await changed;
    const repeated = await request(path, { token, method: 'PATCH' });
    assert.equal(repeated.data.notification.readAt, read.data.notification.readAt);
    assert.equal((await request('/notifications/unread-count', { token })).data.unreadCount, 21);

    assert.equal((await request('/notifications/read-all', { token, method: 'PATCH' })).data.modifiedCount, 21);
    assert.equal((await request('/notifications?unread=true', { token })).pagination.total, 0);
    socket.disconnect();
  });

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

  function assertPreview(ride, id) {
    assert.equal(ride?._id, id);
    assert.deepEqual(ride.startPoint, { address: 'Toshkent' });
    assert.deepEqual(ride.endPoint, { address: 'Samarqand' });
    assert.equal(Object.hasOwn(ride, 'passenger'), false);
    assert.equal(Object.hasOwn(ride, 'notes'), false);
    assert.equal(ride.passengerCount, 1);
  }

  const poolSocket = await socketFor(otherDriver.token);
  const poolJoined = once(poolSocket, 'driver:online:success', { signal: AbortSignal.timeout(4000) });
  poolSocket.emit('driver:online');
  await poolJoined;
  const ownerSocket = await socketFor(passenger.accessToken);
  const newRide = once(poolSocket, 'ride:new', { signal: AbortSignal.timeout(4000) });

  const first = await makeRide(passenger.accessToken);
  assertPreview((await newRide)[0].ride, first);
  const legacyBroadcast = once(poolSocket, 'ride:new', { signal: AbortSignal.timeout(4000) });
  ownerSocket.emit('ride:create', { rideId: first });
  assertPreview((await legacyBroadcast)[0].ride, first);

  const activeRequests = await request('/rides/active-list', { token: driver.token });
  assertPreview(activeRequests.data.find((ride) => ride._id === first), first);
  const driverSearch = await request('/rides/search?q=Toshkent', { token: driver.token });
  assertPreview(driverSearch.data.find((ride) => ride._id === first), first);
  const exactSearch = await request('/rides/search?q=NamunaMahalla', { token: driver.token });
  assert.equal(exactSearch.pagination.total, 0);
  const details = await request(`/rides/${first}`, { token: driver.token });
  assertPreview(details.data.ride, first);
  const matches = await request(`/driver-trips/${driver.trip._id}/matches`, { token: driver.token });
  assertPreview(matches.data.rides.find((ride) => ride._id === first), first);

  const legacyRide = await Ride.create({
    ...requestPayload, originCity: null, destinationCity: null,
    passenger: otherPassenger.user._id, proposedPrice: 60000,
  });
  const legacyMatches = await request(`/driver-trips/${driver.trip._id}/matches`, { token: driver.token });
  const legacyId = String(legacyRide._id);
  assertPreview(legacyMatches.data.rides.find((ride) => ride._id === legacyId), legacyId);
  await Ride.deleteOne({ _id: legacyRide._id });
  const ownerDetails = await request(`/rides/${first}`, { token: passenger.accessToken });
  assert.equal(ownerDetails.data.ride.passenger.phoneNumber, phone(1));
  assert.deepEqual(ownerDetails.data.ride.startPoint.location.coordinates, [69.24, 41.31]);
  const adminRequests = await request('/rides/active-list', { token: adminToken });
  assert.equal(adminRequests.data.find((ride) => ride._id === first).passenger.phoneNumber, phone(1));

  const newOffer = once(ownerSocket, 'offer:new', { signal: AbortSignal.timeout(4000) });
  const offer = await makeOffer(first, driver);
  assert.equal(Object.hasOwn((await newOffer)[0].offer.driver, 'phoneNumber'), false);
  const pendingOffers = await request(`/offers/ride/${first}`, { token: passenger.accessToken });
  assert.equal(Object.hasOwn(pendingOffers.data.offers[0].driver, 'phoneNumber'), false);
  const myPendingOffers = await request('/offers/my', { token: driver.token });
  assertPreview(myPendingOffers.data.find((entry) => entry._id === offer).ride, first);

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
  const assignedDetails = await request(`/rides/${first}`, { token: assigned.token });
  assert.equal(assignedDetails.data.ride.passenger.phoneNumber, phone(1));
  assert.equal(assignedDetails.data.ride.startPoint.address, requestPayload.startPoint.address);
  assert.equal((await request(`/rides/${first}`, { token: unassigned.token })).status, 403);
  const assignedSearch = await request('/rides/search?q=NamunaMahalla', { token: assigned.token });
  assert.equal(assignedSearch.data.find((ride) => ride._id === first).passenger.phoneNumber, phone(1));
  const displayOffers = await request(`/offers/ride/${first}`, { token: passenger.accessToken });
  assert.match(displayOffers.data.offers.find((entry) => entry._id === winningOffer).driver.phoneNumber, /^\+998/);
  assert.equal(Object.hasOwn(displayOffers.data.offers.find((entry) => entry._id !== winningOffer).driver, 'phoneNumber'), false);
  const myRejectedOffers = await request('/offers/my', { token: unassigned.token });
  assertPreview(myRejectedOffers.data.find((entry) => entry.ride._id === first).ride, first);

  const sos = await mutate(`/rides/${first}/sos`, passenger.accessToken, 'POST', { location: { lat: 41, lng: 69 } });
  assert.equal(sos.status, 200, sos.message);
  assert.equal((await mutate(`/rides/${first}/sos`, unassigned.token, 'POST', {})).status, 403);
  assert.equal((await request('/admin/sos', { token: adminToken })).data.requests.length, 1);
  const sosUpdate = once(ownerSocket, 'ride:sos_updated', { signal: AbortSignal.timeout(4000) });
  assert.equal((await mutate(`/admin/sos/${sos.data.request._id}/review`, adminToken)).status, 200);
  assert.equal((await sosUpdate)[0].rideId, first);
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
  const assignedJoined = once(assignedSocket, 'ride:joined', { signal: AbortSignal.timeout(4000) });
  assignedSocket.emit('ride:join', { rideId: activeId });
  await assignedJoined;

  const delivered = once(assignedSocket, 'message:new', { signal: AbortSignal.timeout(4000) });
  passengerSocket.emit('message:send', { rideId: activeId, text: 'Pickup confirmed', receiverId: String(assigned.trip.driver) });
  const [chatEvent] = await delivered;
  const chatHistory = once(assignedSocket, 'messages:list', { signal: AbortSignal.timeout(4000) });
  assignedSocket.emit('messages:get', { rideId: activeId });
  const [{ messages }] = await chatHistory;
  assert.equal(messages[0]._id, chatEvent.message._id);
  assert.equal(messages[0].receiver, String(assigned.trip.driver));
  const readReceipt = once(passengerSocket, 'message:read:ack', { signal: AbortSignal.timeout(4000) });
  assignedSocket.emit('message:read', { rideId: activeId, messageIds: [chatEvent.message._id, activeId] });
  assert.deepEqual((await readReceipt)[0].messageIds, [chatEvent.message._id]);

  const denied = new Promise((resolve) => unassignedSocket.once('error', resolve));
  unassignedSocket.emit('ride:status:update', { rideId: activeId, status: 'completed' });
  assert.equal((await denied).message, 'Access denied');
  const liveStatus = once(passengerSocket, 'ride:status_updated', { signal: AbortSignal.timeout(4000) });
  assignedSocket.emit('ride:status:update', { rideId: activeId, status: 'in_progress' });
  assert.equal((await liveStatus)[0].status, 'in_progress');
  assert.equal((await mutate(`/rides/${activeId}/start`, unassigned.token)).status, 403);
  assert.equal((await mutate(`/rides/${activeId}/start`, assigned.token)).data.status, 'in_progress');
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
  assert.equal(metrics.data.weeks[0].requested, 3);
  assert.equal(metrics.data.weeks[0].withoutOffer, 0);
  assert.equal(metrics.data.weeks[0].firstOfferSample, 3);

  await t.test('pilot metrics account for legacy offers, empty weeks and role permissions', async () => {
    const createdAt = new Date(Date.now() - 9 * 24 * 60 * 60 * 1000);
    const [legacy] = await Ride.create([null, 10, 20, 40, 100, null].map((delay) => ({
      ...requestPayload,
      passenger: otherPassenger.user._id,
      proposedPrice: 60000,
      status: 'cancelled',
      createdAt,
      firstOfferAt: delay === null ? undefined : new Date(createdAt.getTime() + delay * 1000),
    })));
    await Offer.create([[driver, 55], [otherDriver, 30]].map(([owner, delay]) => ({
      ride: legacy._id,
      driver: owner.trip.driver,
      offeredPrice: 60000,
      availableSeats: 1,
      createdAt: new Date(createdAt.getTime() + delay * 1000),
    })));
    const newMetrics = await request('/admin/stats/pilot', { token: adminToken });
    assert.equal(newMetrics.status, 200, newMetrics.message);
    const { weeks, asOf } = newMetrics.data;
    assert.equal(weeks.length, 4);
    assert.equal(weeks[0].to, asOf);
    assert.equal(weeks[1].requested, 6);
    assert.equal(weeks[1].withoutOffer, 1);
    assert.equal(weeks[1].firstOfferSample, 5);
    assert.equal(weeks[1].firstOfferAvgSeconds, 40);
    assert.equal(weeks[1].firstOfferP50Seconds, 30);
    assert.equal(weeks[1].firstOfferP90Seconds, 100);
    assert.equal(weeks[2].requested, 0);
    assert.equal(weeks[2].firstOfferP90Seconds, null);
    assert.equal((await request('/admin/stats/pilot', { token: activePassenger.accessToken })).status, 403);
  });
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

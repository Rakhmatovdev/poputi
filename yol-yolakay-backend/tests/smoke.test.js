process.env.NODE_ENV = 'test';
'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const mongoose = require('mongoose');

async function closeHandles() {
  try {
    const redisClient = require('../src/config/redis');
    if (redisClient.status !== 'end' && redisClient.status !== 'wait') {
      await redisClient.quit();
    }
  } catch {
    // Ignore cleanup failures in import smoke tests.
  }

  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect();
  }
}

test('app imports without route wiring errors', async (t) => {
  t.after(closeHandles);

  const app = require('../src/app');
  assert.equal(typeof app, 'function');
});

test('controllers export route handlers', () => {
  const controllers = {
    offer: require('../src/controllers/offer.controller'),
    ride: require('../src/controllers/ride.controller'),
    user: require('../src/controllers/user.controller'),
    driver: require('../src/controllers/driver.controller'),
    driverTrip: require('../src/controllers/driverTrip.controller'),
    admin: require('../src/controllers/admin.controller'),
    notification: require('../src/controllers/notification.controller'),
  };

  for (const [name, controller] of Object.entries(controllers)) {
    for (const [handlerName, handler] of Object.entries(controller)) {
      assert.equal(typeof handler, 'function', `${name}.${handlerName} must be a function`);
    }
  }
});

test.after(closeHandles);
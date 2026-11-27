process.env.NODE_ENV = 'test';
'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');

test('development Redis fallback supports app commands', async () => {
  process.env.NODE_ENV = 'development';
  process.env.REDIS_OPTIONAL = 'true';

  const redis = require('../src/config/redis');
  assert.equal(await redis.ping(), 'PONG');

  await redis.setex('otp:test', 60, '1234');
  assert.equal(await redis.get('otp:test'), '1234');
  assert.ok(await redis.ttl('otp:test') > 0);

  await redis.sadd('drivers:online', 'driver-1');
  assert.deepEqual(await redis.smembers('drivers:online'), ['driver-1']);
  assert.equal(await redis.scard('drivers:online'), 1);

  await redis.setex('online:user-1', 60, '1');
  const [, keys] = await redis.scan('0', 'MATCH', 'online:*', 'COUNT', 100);
  assert.deepEqual(keys, ['online:user-1']);

  await redis.del('otp:test', 'online:user-1');
  await redis.srem('drivers:online', 'driver-1');
  await redis.quit();
});
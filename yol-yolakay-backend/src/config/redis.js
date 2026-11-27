'use strict';

const { EventEmitter } = require('events');
const Redis = require('ioredis');
const logger = require('../utils/logger');

class MemoryRedis extends EventEmitter {
  constructor() {
    super();
    this.status = 'ready';
    this.values = new Map();
    this.sets = new Map();
  }

  _purgeIfExpired(key) {
    const entry = this.values.get(key);
    if (entry?.expiresAt && entry.expiresAt <= Date.now()) {
      this.values.delete(key);
      return true;
    }
    return false;
  }

  async ping() {
    return 'PONG';
  }

  async setex(key, seconds, value) {
    this.values.set(key, { value: String(value), expiresAt: Date.now() + Number(seconds) * 1000 });
    return 'OK';
  }

  async get(key) {
    if (this._purgeIfExpired(key)) return null;
    return this.values.get(key)?.value ?? null;
  }

  async set(key, value, _expiry, seconds, _condition) {
    this._purgeIfExpired(key);
    if (this.values.has(key)) return null;
    return this.setex(key, seconds, value);
  }

  async compareAndDelete(key, value) {
    this._purgeIfExpired(key);
    if (this.values.get(key)?.value !== value) return 0;
    return this.del(key);
  }

  async consumeOtp(key, attempt) {
    this._purgeIfExpired(key);
    const entry = this.values.get(key);
    if (!entry) return 0;
    const [code, failures = '0'] = entry.value.split(':');
    if (code === attempt) return this.del(key);
    const nextFailures = Number(failures) + 1;
    if (nextFailures >= 5) this.values.delete(key);
    else entry.value = `${code}:${nextFailures}`;
    return 0;
  }

  async del(...keys) {
    let count = 0;
    keys.forEach((key) => {
      if (this.values.delete(key)) count++;
      if (this.sets.delete(key)) count++;
    });
    return count;
  }

  async ttl(key) {
    if (this._purgeIfExpired(key)) return -2;
    const entry = this.values.get(key);
    if (!entry) return -2;
    if (!entry.expiresAt) return -1;
    return Math.max(0, Math.ceil((entry.expiresAt - Date.now()) / 1000));
  }

  async sadd(key, value) {
    if (!this.sets.has(key)) this.sets.set(key, new Set());
    const set = this.sets.get(key);
    const before = set.size;
    set.add(String(value));
    return set.size > before ? 1 : 0;
  }

  async srem(key, value) {
    return this.sets.get(key)?.delete(String(value)) ? 1 : 0;
  }

  async smembers(key) {
    return [...(this.sets.get(key) ?? [])];
  }

  async scard(key) {
    return this.sets.get(key)?.size ?? 0;
  }

  _match(pattern, key) {
    const escaped = pattern.replace(/[.+^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*');
    return new RegExp(`^${escaped}$`).test(key);
  }

  async keys(pattern) {
    for (const key of [...this.values.keys()]) this._purgeIfExpired(key);
    return [...new Set([...this.values.keys(), ...this.sets.keys()])].filter((key) => this._match(pattern, key));
  }

  async scan(cursor, _matchKeyword, pattern, _countKeyword, count = 100) {
    const all = await this.keys(pattern || '*');
    const start = Number(cursor) || 0;
    const end = Math.min(start + Number(count), all.length);
    const nextCursor = end >= all.length ? '0' : String(end);
    return [nextCursor, all.slice(start, end)];
  }

  async quit() {
    this.status = 'end';
    this.emit('end');
    return 'OK';
  }

  disconnect() {
    this.status = 'end';
    this.emit('end');
  }
}

const redisConfig = {
  retryStrategy(times) {
    if (times > 5) return null;
    const delay = Math.min(times * 500, 5000);
    logger.warn(`Redis reconnecting... attempt ${times}, delay ${delay}ms`);
    return delay;
  },
  maxRetriesPerRequest: 3,
  connectTimeout: 5000,
  enableReadyCheck: true,
  lazyConnect: true,
};

let client;

function shouldUseMemoryRedis(redisUrl) {
  if (process.env.NODE_ENV === 'production' || process.env.PILOT_MODE === 'true') return false;
  if (redisUrl === 'memory://') return true;
  return process.env.REDIS_OPTIONAL === 'true';
}

function getRedisClient() {
  if (client) return client;

  const redisUrl = process.env.REDIS_URL || 'redis://localhost:6379';

  if (shouldUseMemoryRedis(redisUrl)) {
    if (process.env.NODE_ENV !== 'test' && process.env.npm_lifecycle_event !== 'test' && !process.argv.some((arg) => arg.includes('--test'))) {
      logger.warn('Using in-memory Redis fallback. Do not use this mode in production.');
    }
    client = new MemoryRedis();
    return client;
  }

  client = new Redis(redisUrl, redisConfig);
  client.defineCommand('compareAndDelete', {
    numberOfKeys: 1,
    lua: "if redis.call('GET', KEYS[1]) == ARGV[1] then return redis.call('DEL', KEYS[1]) end return 0",
  });
  client.defineCommand('consumeOtp', {
    numberOfKeys: 1,
    lua: `
      local value = redis.call('GET', KEYS[1])
      if not value then return 0 end
      local code, failures = string.match(value, '^([^:]+):(%d+)$')
      code = code or value
      if code == ARGV[1] then return redis.call('DEL', KEYS[1]) end
      local nextFailures = (tonumber(failures) or 0) + 1
      if nextFailures >= 5 then
        redis.call('DEL', KEYS[1])
      else
        redis.call('SET', KEYS[1], code .. ':' .. nextFailures, 'KEEPTTL')
      end
      return 0
    `,
  });

  client.on('connect', () => {
    logger.info('Redis client connecting...');
  });

  client.on('ready', () => {
    logger.info('Redis client ready');
  });

  client.on('error', (err) => {
    logger.error('Redis client error:', err.message);
  });

  client.on('close', () => {
    logger.warn('Redis connection closed');
  });

  client.on('reconnecting', () => {
    logger.info('Redis client reconnecting...');
  });

  client.on('end', () => {
    logger.warn('Redis connection ended');
  });

  return client;
}

module.exports = getRedisClient();

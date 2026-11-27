process.env.NODE_ENV = 'test';
'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { resolveDemoAccount } = require('../src/controllers/auth.controller');

test('mock demo phones resolve to distinct roles', () => {
  process.env.OTP_MOCK = 'true';

  assert.equal(resolveDemoAccount('+998901234567')?.role, 'user');
  assert.equal(resolveDemoAccount('+998912345678')?.role, 'driver');
  assert.equal(resolveDemoAccount('+998933333333')?.role, 'admin');
});

test('demo role mapping is disabled outside mock mode', () => {
  process.env.OTP_MOCK = 'false';
  assert.equal(resolveDemoAccount('+998933333333'), null);
});
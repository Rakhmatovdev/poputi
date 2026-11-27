'use strict';

const logger = require('../utils/logger');

const ESKIZ_URL = 'https://notify.eskiz.uz/api';
let cachedToken;
let loginRequest;

function isMockOTP() {
  return process.env.NODE_ENV !== 'production' && process.env.PILOT_MODE !== 'true'
    && process.env.OTP_MOCK === 'true';
}

async function getToken() {
  if (cachedToken) return cachedToken;
  if (!process.env.ESKIZ_EMAIL || !process.env.ESKIZ_PASSWORD) {
    if (process.env.ESKIZ_TOKEN) return process.env.ESKIZ_TOKEN;
    throw new Error('Eskiz credentials are missing');
  }

  loginRequest ??= (async () => {
    const response = await fetch(`${ESKIZ_URL}/auth/login`, {
      method: 'POST',
      body: new URLSearchParams({ email: process.env.ESKIZ_EMAIL, password: process.env.ESKIZ_PASSWORD }),
      signal: AbortSignal.timeout(5000),
    });
    if (!response.ok) throw new Error('Eskiz login failed');
    const { data } = await response.json();
    if (!data?.token) throw new Error('Eskiz did not return a token');
    cachedToken = data.token;
    return cachedToken;
  })().finally(() => { loginRequest = undefined; });
  return loginRequest;
}

function sendWithToken(token, phoneNumber, message) {
  return fetch(`${ESKIZ_URL}/message/sms/send`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}` },
    body: new URLSearchParams({
      mobile_phone: phoneNumber.slice(1),
      message,
      from: process.env.ESKIZ_SENDER || '4546',
    }),
    signal: AbortSignal.timeout(5000),
  });
}

async function sendSMS(phoneNumber, message) {
  if (isMockOTP()) return true;
  try {
    const token = await getToken();
    let response = await sendWithToken(token, phoneNumber, message);
    if (response.status === 401 && process.env.ESKIZ_EMAIL && process.env.ESKIZ_PASSWORD) {
      if (cachedToken === token) cachedToken = undefined;
      response = await sendWithToken(await getToken(), phoneNumber, message);
    }
    if (!response.ok) throw new Error('Eskiz rejected SMS');
    const result = await response.json();
    if (!['waiting', 'accepted', 'success', 'sent'].includes(result.status)) {
      throw new Error('Eskiz did not accept SMS');
    }
    return true;
  } catch {
    logger.warn('OTP SMS delivery request failed');
    return false;
  }
}

module.exports = { sendSMS, isMockOTP };

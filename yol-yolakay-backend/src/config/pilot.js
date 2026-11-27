'use strict';

function pilotPhones() {
  return (process.env.PILOT_PHONE_ALLOWLIST || '').split(',').map((phone) => phone.trim()).filter(Boolean);
}

function pilotAllows(phoneNumber) {
  return process.env.PILOT_MODE !== 'true' || pilotPhones().includes(phoneNumber);
}

function requirePilotConfiguration() {
  if (process.env.PILOT_MODE !== 'true') return;
  const required = [
    'MONGO_URI', 'REDIS_URL', 'CLIENT_URL', 'JWT_ACCESS_SECRET', 'JWT_REFRESH_SECRET',
    'DGIS_API_KEY', 'FCM_PROJECT_ID', 'SENTRY_DSN',
  ];
  const missing = required.filter((key) => !process.env[key]);
  if (!process.env.ESKIZ_TOKEN && !(process.env.ESKIZ_EMAIL && process.env.ESKIZ_PASSWORD)) {
    missing.push('Eskiz credentials');
  }
  const phones = pilotPhones();
  if (!phones.length || phones.some((phone) => !/^\+998\d{9}$/.test(phone))) {
    missing.push('valid PILOT_PHONE_ALLOWLIST');
  }
  if (missing.length) throw new Error(`Pilot configuration missing: ${missing.join(', ')}`);
}

module.exports = { pilotAllows, requirePilotConfiguration };

'use strict';

const { applicationDefault, getApps, initializeApp } = require('firebase-admin/app');
const { getMessaging } = require('firebase-admin/messaging');
const PushDevice = require('../models/PushDevice');
const User = require('../models/User');
const logger = require('../utils/logger');

const pushTypes = new Set(['new_offer', 'offer_accepted', 'chat_message']);
const expiredErrors = new Set([
  'messaging/registration-token-not-registered',
  'messaging/invalid-registration-token',
]);

async function sendPush({ _id, recipient, type, title, data }) {
  if (!process.env.FCM_PROJECT_ID || !pushTypes.has(type) || !data?.rideId) return;
  const active = await User.exists({ _id: recipient, isActive: true });
  if (!active) return;
  const devices = await PushDevice.find({ user: recipient }).select('_id').lean();
  if (!devices.length) return;
  const app = getApps()[0] || initializeApp({
    credential: applicationDefault(), projectId: process.env.FCM_PROJECT_ID,
  });
  const messaging = getMessaging(app);

  await Promise.all(devices.map(async ({ _id: token }) => {
    try {
      await messaging.send({
        token,
        notification: { title },
        data: {
          type,
          rideId: String(data.rideId),
          notificationId: String(_id),
          recipient: String(recipient),
        },
      });
    } catch (err) {
      if (expiredErrors.has(err.code)) {
        await PushDevice.deleteOne({ _id: token, user: recipient });
      } else {
        logger.warn('FCM delivery failed', { code: err.code });
      }
    }
  }));
}

module.exports = { sendPush };

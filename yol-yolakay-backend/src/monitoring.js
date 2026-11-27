'use strict';

require('dotenv').config();
const Sentry = require('@sentry/node');

if (process.env.SENTRY_DSN) {
  Sentry.init({
    dsn: process.env.SENTRY_DSN,
    environment: process.env.APP_ENV || process.env.NODE_ENV,
    sendDefaultPii: false,
    beforeSend(event) {
      const values = event.exception?.values?.map(({ type, stacktrace }) => ({
        type,
        value: 'Application error',
        stacktrace: {
          frames: stacktrace?.frames?.map(({ filename, lineno, colno, function: name }) => ({
            filename: filename?.split(/[?#]/)[0], lineno, colno, function: name,
          })),
        },
      }));
      return {
        event_id: event.event_id, timestamp: event.timestamp, platform: event.platform,
        environment: event.environment, release: event.release, level: event.level, exception: { values },
      };
    },
  });
}

module.exports = Sentry;

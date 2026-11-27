import * as Sentry from '@sentry/react';

if (import.meta.env.VITE_SENTRY_DSN) {
  Sentry.init({
    dsn: import.meta.env.VITE_SENTRY_DSN,
    environment: import.meta.env.VITE_APP_ENV || import.meta.env.MODE,
    beforeSend(event) {
      const exception = event.exception?.values?.map(({ type, stacktrace }) => ({
        type,
        value: 'Application error',
        stacktrace: {
          frames: stacktrace?.frames?.map(({ filename, lineno, colno, function: name }) => ({
            filename: filename?.split(/[?#]/)[0], lineno, colno, function: name,
          })),
        },
      }));
      return {
        type: event.type, event_id: event.event_id, timestamp: event.timestamp, platform: event.platform,
        environment: event.environment, release: event.release, level: event.level,
        exception: { values: exception },
      };
    },
  });
}

export const reportError = Sentry.captureException;

import { randomUUID } from 'node:crypto';
import { defineConfig } from '@playwright/test';

const mongoUri = process.env.MONGO_TEST_URI;
const redisUrl = process.env.REDIS_TEST_URL;
if (!mongoUri || !redisUrl) {
  throw new Error('Set MONGO_TEST_URI and REDIS_TEST_URL to dedicated test services before running the pilot smoke test.');
}

const mongoDatabase = `yol_web_test_${randomUUID().replaceAll('-', '')}`;
const mongo = new URL(mongoUri);
mongo.pathname = `/${mongoDatabase}`;

const apiOrigin = 'http://127.0.0.1:5099';
const webOrigin = 'http://127.0.0.1:4179';

export default defineConfig({
  testDir: './tests',
  testMatch: 'pilot.spec.ts',
  timeout: 75_000,
  use: { baseURL: webOrigin, actionTimeout: 12_000, trace: 'retain-on-failure' },
  webServer: [
    {
      command: 'node server.js',
      cwd: '../yol-yolakay-backend',
      url: `${apiOrigin}/api/ready`,
      env: {
        PORT: '5099',
        NODE_ENV: 'test',
        CLIENT_URL: webOrigin,
        MONGO_URI: mongo.toString(),
        REDIS_URL: redisUrl,
        REDIS_OPTIONAL: 'false',
        PILOT_MODE: 'false',
        OTP_MOCK: 'true',
        SENTRY_DSN: '',
        FCM_PROJECT_ID: '',
        JWT_ACCESS_SECRET: randomUUID(),
        JWT_REFRESH_SECRET: randomUUID(),
      },
    },
    {
      command: 'npm run dev -- --host 127.0.0.1 --port 4179 --strictPort',
      url: webOrigin,
      env: {
        VITE_API_URL: `${apiOrigin}/api`,
        VITE_SOCKET_URL: apiOrigin,
        VITE_ANDROID_PUSH: 'false',
        VITE_APP_ENV: 'test',
        VITE_ENABLE_DEMO: 'false',
        VITE_SENTRY_DSN: '',
      },
    },
  ],
});

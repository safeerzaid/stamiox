import { defineConfig, devices } from '@playwright/test';
import path from 'path';

/**
 * Browser tests. They start their OWN copies of the app on other ports, so they never touch
 * the development servers or data:
 *   backend  → http://localhost:5055, TEST database (DATABASE_URL_TEST), its own data folder
 *   website  → http://localhost:3055, built into .next-e2e
 * global-setup empties the test auth tables and the e2e data/email folders first.
 */
/** the browser tests' own super admin, created by the test backend at start (never used anywhere else) */
export const E2E_ADMIN = { email: 'e2e-superadmin@example.com', password: 'E2e-Lantern-Admin-2026' };
process.env.E2E_ADMIN_EMAIL = E2E_ADMIN.email; // the reset keeps this account

const BACKEND_PORT = 5055;
const WEB_PORT = 3055;
const backendDir = path.join(__dirname, '..', 'backend');

export default defineConfig({
  testDir: './e2e',
  globalSetup: './e2e/global-setup.ts',
  fullyParallel: false,
  workers: 1,
  timeout: 90_000,
  expect: { timeout: 15_000 },
  retries: 0,
  reporter: [['list']],
  use: {
    baseURL: `http://localhost:${WEB_PORT}`,
    locale: 'en-IN',
    trace: 'retain-on-failure',
    navigationTimeout: 60_000,
  },
  projects: [
    { name: 'desktop', use: { ...devices['Desktop Chrome'] }, testIgnore: /mobile\.spec\.ts/ },
    { name: 'mobile', use: { ...devices['Pixel 7'] }, testMatch: /mobile\.spec\.ts/ },
  ],
  webServer: [
    {
      command: 'node scripts/with-test-db.js npx ts-node src/index.ts',
      cwd: backendDir,
      url: `http://localhost:${BACKEND_PORT}/health`,
      timeout: 120_000,
      reuseExistingServer: false,
      env: {
        PORT: String(BACKEND_PORT),
        BETTER_AUTH_URL: `http://localhost:${WEB_PORT}`,
        DATA_STORE_DIR: path.join(backendDir, 'data-store-test', 'e2e'),
        EMAIL_CAPTURE_DIR: path.join(backendDir, '.mail-outbox', 'e2e'),
        // the test super admin (test database only)
        ADMIN_EMAIL: E2E_ADMIN.email,
        ADMIN_PASSWORD: E2E_ADMIN.password,
        ADMIN_NAME: 'E2E Super Admin',
      },
    },
    {
      // E2E_PROD=1: the production build (for speed measurements); otherwise the dev server
      command: process.env.E2E_PROD ? `npx next build && npx next start -p ${WEB_PORT}` : `npx next dev -p ${WEB_PORT}`,
      url: `http://localhost:${WEB_PORT}/login`,
      timeout: process.env.E2E_PROD ? 600_000 : 240_000,
      reuseExistingServer: false,
      env: {
        BACKEND_ORIGIN: `http://localhost:${BACKEND_PORT}`,
        NEXT_DIST_DIR: process.env.E2E_PROD ? '.next-e2e-prod' : '.next-e2e',
        // the tests keep checking the forgot-password flow so it still works when switched back on
        NEXT_PUBLIC_FORGOT_PASSWORD: 'on',
      },
    },
  ],
});

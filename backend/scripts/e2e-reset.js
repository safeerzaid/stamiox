#!/usr/bin/env node
/**
 * Browser tests only: empties the auth tables of the TEST database and the e2e data folders.
 * Run it through with-test-db.js (which points DATABASE_URL at DATABASE_URL_TEST):
 *   node scripts/with-test-db.js node scripts/e2e-reset.js
 *   ... e2e-reset.js --rate-limits-only   (only forgets the login/sign-up attempt counters)
 * Refuses anything that is not a local database whose name contains "test".
 */
const fs = require('fs');
const path = require('path');

const url = new URL(process.env.DATABASE_URL || 'postgres://invalid/');
const dbName = url.pathname.replace(/^\//, '');
if (process.env.NODE_ENV !== 'test' || !['localhost', '127.0.0.1', '::1', '[::1]'].includes(url.hostname) || !/test/i.test(dbName)) {
  console.error('e2e-reset: not the local test database — refusing to run.');
  process.exit(1);
}

const onlyLimits = process.argv.includes('--rate-limits-only');
const root = path.join(__dirname, '..');
if (!onlyLimits) for (const dir of [path.join(root, 'data-store-test', 'e2e'), path.join(root, '.mail-outbox', 'e2e')]) {
  fs.rmSync(dir, { recursive: true, force: true });
  fs.mkdirSync(dir, { recursive: true });
}

const { PrismaClient } = require('../src/generated/auth-prisma');
const prisma = new PrismaClient();
// the browser tests' own super admin (created from ADMIN_EMAIL when the test backend starts) is kept
const keep = (process.env.E2E_ADMIN_EMAIL || '').toLowerCase();
const APP_TABLES = '"verification", "rateLimit", "login_event", "design", "favourite", "export_record", "activity", "audit_log", "view_as_grant", "ai_usage", "app_meta"';
const job = onlyLimits
  ? prisma.$executeRawUnsafe('TRUNCATE TABLE "rateLimit"')
  : prisma.$transaction([
      prisma.$executeRawUnsafe('DELETE FROM "user" WHERE email <> $1', keep),
      prisma.$executeRawUnsafe('DELETE FROM "session"'),
      prisma.$executeRawUnsafe(`TRUNCATE TABLE ${APP_TABLES}`),
    ]);
job
  .then(() => console.log(onlyLimits ? 'e2e-reset: rate-limit counters cleared' : 'e2e-reset: test accounts and data emptied'))
  .catch((e) => {
    console.error('e2e-reset failed:', e.message);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());

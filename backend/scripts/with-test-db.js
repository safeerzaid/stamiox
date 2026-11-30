#!/usr/bin/env node
/**
 * Runs a command against the TEST database: DATABASE_URL is replaced by DATABASE_URL_TEST and
 * NODE_ENV is "test". Refuses to run if DATABASE_URL_TEST is missing or not on this computer.
 *   node scripts/with-test-db.js prisma migrate deploy --schema prisma/auth/schema.prisma
 */
require('dotenv').config({ path: require('path').join(__dirname, '..', '.env') });
const { spawnSync } = require('child_process');

const testUrl = process.env.DATABASE_URL_TEST;
if (!testUrl) {
  console.error('DATABASE_URL_TEST is not set in backend/.env');
  process.exit(1);
}
const host = new URL(testUrl).hostname;
if (!['localhost', '127.0.0.1', '::1', '[::1]'].includes(host)) {
  console.error('DATABASE_URL_TEST is not a local database — refusing to run.');
  process.exit(1);
}
const [cmd, ...args] = process.argv.slice(2);
if (!cmd) {
  console.error('usage: node scripts/with-test-db.js <command> [args...]');
  process.exit(1);
}
const res = spawnSync(cmd, args, {
  stdio: 'inherit',
  shell: process.platform === 'win32',
  env: { ...process.env, DATABASE_URL: testUrl, NODE_ENV: 'test' },
});
process.exit(res.status ?? 1);

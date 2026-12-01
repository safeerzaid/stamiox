/**
 * Runs before every test file, before the app is imported:
 * - the TEST database only (DATABASE_URL_TEST, must be local and named *test*)
 * - a fresh temporary copy of nothing for the JSON data store and for captured emails
 */
import fs from 'fs';
import os from 'os';
import path from 'path';
import dotenv from 'dotenv';

dotenv.config({ path: path.join(__dirname, '..', '.env') });

const testUrl = process.env.DATABASE_URL_TEST;
if (!testUrl) throw new Error('DATABASE_URL_TEST is not set in backend/.env');
const u = new URL(testUrl);
if (!['localhost', '127.0.0.1', '::1', '[::1]'].includes(u.hostname) || !/test/i.test(u.pathname)) {
  throw new Error('Tests only run against a LOCAL database whose name contains "test".');
}

process.env.NODE_ENV = 'test';
process.env.DATABASE_URL = testUrl;
process.env.BETTER_AUTH_URL = 'http://localhost:3000';
process.env.TRUSTED_ORIGINS = '';
process.env.BETTER_AUTH_SECRET ||= 'test-secret-only-for-automated-tests-0123456789';

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'stampdraw-test-'));
process.env.DATA_STORE_DIR = path.join(tmp, 'data');
process.env.EMAIL_CAPTURE_DIR = path.join(tmp, 'mail');
fs.mkdirSync(process.env.DATA_STORE_DIR, { recursive: true });
fs.mkdirSync(process.env.EMAIL_CAPTURE_DIR, { recursive: true });

/*
 * Have I Been Pwned stand-in (tests never call the internet):
 *  - the password "Breached-Password-123" is reported as found in a data leak
 *  - globalThis.__HIBP_DOWN = true makes the service unreachable (password must still be accepted)
 */
import crypto from 'crypto';
const BREACHED = 'Breached-Password-123';
const realFetch = globalThis.fetch;
globalThis.fetch = (async (input: any, init?: any) => {
  const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
  if (url.startsWith('https://api.pwnedpasswords.com/range/')) {
    if ((globalThis as any).__HIBP_DOWN) throw new TypeError('fetch failed (test: service down)');
    const sha = crypto.createHash('sha1').update(BREACHED).digest('hex').toUpperCase();
    const prefix = url.split('/').pop()!.toUpperCase();
    const lines = ['0018A45C4D1DEF81644B54AB7F969B88D65:0', '00D4F6E8FA6EECAD2A3AA415EEC418D38EC:2'];
    if (sha.startsWith(prefix)) lines.push(`${sha.slice(5)}:9999`);
    return new Response(lines.join('\r\n'), { status: 200, headers: { 'content-type': 'text/plain' } });
  }
  return realFetch(input, init);
}) as typeof fetch;

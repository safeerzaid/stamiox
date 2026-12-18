import fs from 'fs';
import { execFileSync } from 'child_process';
import path from 'path';
import { expect, type Page } from '@playwright/test';

const OUTBOX = path.join(__dirname, '..', '..', 'backend', '.mail-outbox', 'e2e');

let n = 0;
/** A fresh account's details (unique per call). */
export function newPerson() {
  n += 1;
  const tag = `${Date.now().toString(36)}${n}`;
  return {
    username: `e2e_${tag}`.slice(0, 20),
    email: `e2e-${tag}@example.com`,
    // Indian mobile: starts with 9, 10 digits
    mobile: `9${String(Date.now() + n).slice(-9)}`,
    password: `Stamp-e2e-${tag}-pass`,
  };
}

/** The newest 6-digit password-reset code emailed to an address (waits for it to arrive). */
export async function codeFromEmail(to: string, notThis?: string): Promise<string> {
  for (let i = 0; i < 50; i++) {
    const files = fs.existsSync(OUTBOX) ? fs.readdirSync(OUTBOX).filter((f) => f.endsWith('-reset-otp.json')).sort() : [];
    for (const f of files.reverse()) {
      const mail = JSON.parse(fs.readFileSync(path.join(OUTBOX, f), 'utf8'));
      const toList = Array.isArray(mail.to) ? mail.to : [mail.to];
      if (toList.includes(to)) {
        const m = String(mail.text).match(/Your code: (\d{6})/);
        if (m && m[1] !== notThis) return m[1];
        break;
      }
    }
    await new Promise((r) => setTimeout(r, 200));
  }
  throw new Error(`no reset code email for ${to}`);
}

/** The newest link of one kind in the captured emails for an address (waits for it to arrive). */
export async function linkFromEmail(to: string, kind: 'verify-email' | 'reset-password'): Promise<string> {
  for (let i = 0; i < 50; i++) {
    const files = fs.existsSync(OUTBOX) ? fs.readdirSync(OUTBOX).filter((f) => f.endsWith(`-${kind}.json`)).sort() : [];
    for (const f of files.reverse()) {
      const mail = JSON.parse(fs.readFileSync(path.join(OUTBOX, f), 'utf8'));
      const toList = Array.isArray(mail.to) ? mail.to : [mail.to];
      if (toList.includes(to)) {
        const m = String(mail.text).match(/https?:\/\/\S+/);
        if (m) return m[0];
      }
    }
    await new Promise((r) => setTimeout(r, 200));
  }
  throw new Error(`no ${kind} email for ${to}`);
}

export async function register(page: Page, p: ReturnType<typeof newPerson>) {
  await page.goto('/login?tab=register');
  await page.locator('#mobile').fill(p.mobile);
  await page.locator('#username').fill(p.username);
  await page.locator('#email').fill(p.email);
  await page.locator('#password').fill(p.password);
  await page.getByRole('button', { name: 'Create account' }).click();
  // signed in straight away (no confirmation email) → the Studio opens
  await page.waitForURL('**/editor**');
}

export async function login(page: Page, identifier: string, password: string, next?: string) {
  await page.goto(`/login?tab=login${next ? `&next=${encodeURIComponent(next)}` : ''}`);
  await page.locator('#identifier').fill(identifier);
  await page.locator('#password').fill(password);
  await page.getByRole('button', { name: 'Log in', exact: true }).click();
}

/** Registers — which signs in and opens the Studio. */
export async function verifiedUser(page: Page) {
  const p = newPerson();
  await register(page, p);
  return p;
}

/** Forgets the sign-up / login attempt counters in the TEST database, so sign-ups in one test file do not count against the next. */
export function clearRateLimits() {
  execFileSync('node', ['scripts/with-test-db.js', 'node', 'scripts/e2e-reset.js', '--rate-limits-only'], {
    cwd: path.join(__dirname, '..', '..', 'backend'),
    stdio: 'inherit',
  });
}

/** The page's own message box (Next.js also adds an empty role="alert" route announcer, which is skipped). */
export const appAlert = (page: Page) => page.locator('[role="alert"]:not(#__next-route-announcer__)');

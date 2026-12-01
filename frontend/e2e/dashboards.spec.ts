import { test, expect, type Page, type Browser } from '@playwright/test';
import { verifiedUser, clearRateLimits } from './helpers';
import { E2E_ADMIN } from '../playwright.config';

test.beforeEach(() => clearRateLimits());

const skipGuide = async (page: Page) => {
  const skip = page.getByRole('button', { name: /skip/i }).first();
  if (await skip.count()) await skip.click().catch(() => {});
};

async function adminSignIn(page: Page, email: string, password: string) {
  await page.goto('/admin/login');
  await page.getByLabel('Email or username').fill(email);
  await page.getByLabel('Password', { exact: true }).fill(password);
  await page.getByRole('button', { name: 'Sign in' }).click();
}

async function saveDesign(page: Page, title: string) {
  const r = await page.evaluate(async (t) => {
    const res = await fetch('/api/projects', {
      method: 'POST',
      credentials: 'same-origin',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ title: t, shape: 'ROUND', widthMm: 40, heightMm: 40, inkColor: '#111827', elementsJson: [{ id: 'r', type: 'ring', cx: 20, cy: 20, radius: 18, strokeWidth: 0.8 }] }),
    });
    return res.status;
  }, title);
  expect(r).toBe(201);
}

test('My account: designs, security and profile', async ({ page }) => {
  await verifiedUser(page);
  await saveDesign(page, 'Office seal');
  await page.goto('/account');
  await skipGuide(page);
  await expect(page.getByRole('heading', { name: 'My account' })).toBeVisible();
  await expect(page.getByRole('button', { name: /Designs\s*1/ })).toBeVisible();

  await page.getByRole('navigation', { name: 'Account sections' }).getByRole('button', { name: 'Designs' }).click();
  await expect(page.getByText('Office seal')).toBeVisible();
  page.once('dialog', (d) => d.accept('Front desk seal'));
  await page.getByRole('button', { name: 'Rename' }).first().click();
  await expect(page.getByText('Front desk seal').first()).toBeVisible();
  await page.getByRole('button', { name: 'Copy' }).first().click();
  await expect(page.getByText('Front desk seal (copy)')).toBeVisible();
  page.once('dialog', (d) => d.accept());
  await page.getByRole('button', { name: 'Delete' }).first().click();
  await expect(page.getByRole('status')).toContainText('Deleted');

  await page.getByRole('navigation', { name: 'Account sections' }).getByRole('button', { name: 'Security' }).click();
  await expect(page.getByText('This device')).toBeVisible();
  await expect(page.getByRole('cell', { name: 'Signed in' }).first()).toBeVisible();

  await page.getByRole('navigation', { name: 'Account sections' }).getByRole('button', { name: 'Profile' }).click();
  await page.getByLabel('Company (optional)').fill('Stamp Works');
  await page.getByRole('button', { name: 'Save' }).click();
  await expect(page.getByText('Saved.')).toBeVisible();
});

test('My account: add templates — from a design and by uploading a file', async ({ page }) => {
  await verifiedUser(page);
  await saveDesign(page, 'Clinic seal');
  await page.goto('/account?tab=designs');
  await skipGuide(page);
  await page.getByRole('button', { name: 'Make template' }).first().click();
  await expect(page.getByRole('status')).toContainText('added to your templates');

  const nav = page.getByRole('navigation', { name: 'Account sections' });
  await nav.getByRole('button', { name: 'Templates' }).click();
  await expect(page.getByRole('button', { name: 'Upload template' })).toBeVisible();
  await expect(page.getByText('Clinic seal', { exact: true })).toBeVisible();
  await expect(page.getByText('was added to your templates')).toHaveCount(0); // the Designs tab message does not carry over
  await expect(page.getByRole('button', { name: 'Make template' })).toHaveCount(0); // not on templates themselves

  const file = {
    name: 'office-stamp.stampdraw.json',
    mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify({ title: 'Uploaded office stamp', shape: 'ROUND', widthMm: 38, heightMm: 38, defaultData: { inkColor: '#111827', elements: [{ id: 'r1', type: 'ring', cx: 19, cy: 19, radius: 17, strokeWidth: 0.8 }] } })),
  };
  await page.getByLabel('Choose template files').setInputFiles(file);
  await expect(page.getByText('Added 1 template.')).toBeVisible();
  await expect(page.getByText('Uploaded office stamp')).toBeVisible();

  await page.getByRole('button', { name: 'Design a new one' }).click();
  await page.waitForURL('**/editor**');
});

test('super admin: user page, view as user (read-only, banner, audited), logins, audit, limits, system', async ({ page, browser }) => {
  // a normal user with one design
  const userPage = await (await browser.newContext()).newPage();
  const person = await verifiedUser(userPage);
  await saveDesign(userPage, 'Customer seal');

  await adminSignIn(page, E2E_ADMIN.email, E2E_ADMIN.password);
  await page.waitForURL((u) => u.pathname === '/admin');
  await page.goto('/admin/users');
  await page.getByText(person.username).first().click();
  await expect(page.getByText('Security and support')).toBeVisible();

  // view as user
  await page.getByRole('button', { name: 'View as user' }).click();
  await page.getByLabel(/Why do you need this/).fill('Support ticket 42: missing design');
  await page.getByRole('button', { name: 'Start read-only view' }).click();
  await page.waitForURL('**/admin/view-as/**');
  const banner = page.getByRole('status').filter({ hasText: 'Viewing as' });
  await expect(banner).toContainText(`Viewing as`);
  await expect(banner).toContainText('Support ticket 42');
  await expect(page.getByText('Customer seal')).toBeVisible();
  await page.getByRole('button', { name: 'End view' }).click();
  await page.waitForURL('**/admin/users/**');

  await page.goto('/admin/logins');
  await expect(page.getByRole('heading', { name: 'Login activity' })).toBeVisible();
  await expect(page.getByText(person.username).first()).toBeVisible();

  await page.goto('/admin/audit');
  await expect(page.getByText('Started “view as user”')).toBeVisible();
  await expect(page.getByText('Support ticket 42: missing design')).toBeVisible();

  await page.goto('/admin/limits');
  await expect(page.getByLabel('AI requests per account per day')).toBeVisible();
  await page.goto('/admin/system');
  await expect(page.getByText('Database')).toBeVisible();
});

test('admin role: lands on Users and sees only the basics', async ({ page, browser }: { page: Page; browser: Browser }) => {
  const userPage = await (await browser.newContext()).newPage();
  const person = await verifiedUser(userPage);

  // the super admin creates an "admin" account
  const sa = await (await browser.newContext()).newPage();
  await adminSignIn(sa, E2E_ADMIN.email, E2E_ADMIN.password);
  await sa.waitForURL((u) => u.pathname === '/admin');
  const email = `e2e-admin-${Date.now()}@example.com`;
  const made = await sa.evaluate(async (e) => {
    const r = await fetch('/api/admin/admins', { method: 'POST', credentials: 'same-origin', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ email: e, name: 'Support Admin', password: 'Support-Lantern-2026', role: 'ADMIN' }) });
    return r.status;
  }, email);
  expect(made).toBe(201);

  await adminSignIn(page, email, 'Support-Lantern-2026');
  await page.waitForURL('**/admin/users**');
  await expect(page.getByRole('link', { name: 'Audit log' })).toHaveCount(0);
  await expect(page.getByRole('link', { name: 'Login activity' })).toHaveCount(0);
  await page.getByText(person.username).first().click();
  await expect(page.getByRole('button', { name: 'Disable account' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Sign out everywhere' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'View as user' })).toHaveCount(0);
  await expect(page.getByText('Your role shows the basic details only')).toBeVisible();
});

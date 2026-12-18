import { test, expect } from '@playwright/test';
import { newPerson, register, login, codeFromEmail, verifiedUser, clearRateLimits, appAlert } from './helpers';

// each test starts with fresh attempt counters (the limits themselves are tested at the end)
test.beforeEach(() => clearRateLimits());

const PROTECTED = ['/editor', '/dashboard', '/interactive', '/ai-stamp-maker', '/ar-preview'];

test.describe('logged out', () => {
  for (const p of PROTECTED) {
    test(`page ${p} sends a guest to log in and remembers where they were going`, async ({ page }) => {
      await page.goto(`${p}?x=1`);
      await page.waitForURL('**/login**');
      const url = new URL(page.url());
      expect(url.pathname).toBe('/login');
      expect(url.searchParams.get('next')).toBe(`${p}?x=1`);
    });
  }

  test('protected APIs answer 401', async ({ request }) => {
    for (const p of ['/api/account/me', '/api/projects']) {
      const res = await request.get(p);
      expect(res.status(), p).toBe(401);
    }
  });

  test('a forged session cookie is not enough to open a page', async ({ page, context, baseURL }) => {
    await context.addCookies([{ name: 'stampdraw.session_token', value: 'not-a-real-session.sig', url: baseURL! }]);
    await page.goto('/editor');
    await page.waitForURL('**/login**');
  });
});

test('sign up → signed in at once (no email confirmation) → log out → log in by username', async ({ page }) => {
  const p = newPerson();
  await register(page, p); // lands in the Studio

  // every protected page and API is open straight away
  for (const path of PROTECTED) {
    await page.goto(path);
    await expect(page).toHaveURL(new RegExp(path));
  }
  expect((await page.request.get('/api/projects')).status()).toBe(200);

  // the old "Confirm your email" page never stops a signed-in user
  await page.goto('/verify-email?next=%2Faccount');
  await page.waitForURL('**/account**');
  await expect(page.getByText('Confirm your email')).toHaveCount(0);

  // log out via the API the page uses, then everything is closed again
  await page.evaluate(() => fetch('/api/auth/sign-out', { method: 'POST', credentials: 'same-origin', headers: { 'content-type': 'application/json' }, body: '{}' }));
  await page.goto('/editor');
  await page.waitForURL('**/login**');
  expect((await page.request.get('/api/projects')).status()).toBe(401);

  // log in again with the username and password → the Studio opens
  await login(page, p.username, p.password);
  await page.waitForURL('**/editor**');
});

test('wrong password and unknown account show the same message', async ({ page }) => {
  const p = await verifiedUser(page);
  await page.context().clearCookies();

  await login(page, p.email, 'wrong-password-123');
  const a = await appAlert(page).innerText();
  await login(page, 'nobody-here@example.com', 'wrong-password-123');
  const b = await appAlert(page).innerText();
  await login(page, 'no_such_user', 'wrong-password-123');
  const c = await appAlert(page).innerText();
  expect(a).toBe(b);
  expect(b).toBe(c);
  expect(page.url()).toContain('/login');

  // the Log in form always has a "Forgot password?" link
  await page.goto('/login?tab=login');
  await expect(page.getByRole('link', { name: 'Forgot password?' })).toBeVisible();

  // a failed login offers "Forgot password?" — the email typed is carried over
  await login(page, p.email, 'wrong-password-123');
  await page.getByRole('link', { name: /Forgot password/ }).click();
  await page.waitForURL('**/forgot-password**');
  await expect(page.locator('#email')).toHaveValue(p.email);
});

test('login by mobile number works and ignores an outside "next" address', async ({ page }) => {
  const p = await verifiedUser(page);
  await page.context().clearCookies();
  await login(page, p.mobile, p.password, 'https://evil.example.com/steal');
  await page.waitForURL('**/editor**');
  expect(new URL(page.url()).host).toBe('localhost:3055');
});

test('forgot password: same answer for any email, a 6-digit code by email resets once, old password stops working', async ({ page }) => {
  const p = await verifiedUser(page);
  await page.context().clearCookies();

  // unknown email: the same next step as a real one (nobody can probe for accounts)
  await page.goto('/forgot-password');
  await page.locator('#email').fill('nobody-here@example.com');
  await page.getByRole('button', { name: 'Send code' }).click();
  await expect(page.locator('#otp')).toBeVisible();

  await page.goto('/forgot-password');
  await page.locator('#email').fill(p.email);
  await page.getByRole('button', { name: 'Send code' }).click();
  await expect(page.locator('#otp')).toBeVisible();
  const code = await codeFromEmail(p.email);

  // a wrong code is refused
  const newPassword = `${p.password}-new`;
  await page.locator('#otp').fill(code === '000000' ? '111111' : '000000');
  await page.locator('#new-password').fill(newPassword);
  await page.locator('#confirm-password').fill(newPassword);
  await page.getByRole('button', { name: 'Save new password' }).click();
  await expect(page.getByText(/code is wrong or has expired/)).toBeVisible();

  // the right code changes the password
  await page.locator('#otp').fill(code);
  await page.getByRole('button', { name: 'Save new password' }).click();
  await expect(page.getByText('signed out on all devices')).toBeVisible();

  // the same code again is refused
  const again = await page.request.post('/api/auth/email-otp/reset-password', {
    data: { email: p.email, otp: code, password: `${p.password}-other` },
    headers: { origin: new URL(page.url()).origin },
  });
  expect(again.status()).toBe(400);

  await login(page, p.email, p.password);
  await expect(appAlert(page)).toBeVisible();
  await login(page, p.email, newPassword);
  await page.waitForURL('**/editor**');
});

test('session cookie is HttpOnly, SameSite=Lax, and no token is kept in localStorage', async ({ page }) => {
  await verifiedUser(page);
  const cookies = await page.context().cookies();
  const session = cookies.find((c) => c.name.endsWith('stampdraw.session_token'));
  expect(session).toBeTruthy();
  expect(session!.httpOnly).toBe(true);
  expect(session!.sameSite).toBe('Lax');
  const stored = await page.evaluate(() => Object.keys(localStorage).join(','));
  expect(stored).not.toMatch(/token/i);
  // scripts on the page cannot read it
  expect(await page.evaluate(() => document.cookie)).not.toContain('session_token');
});

for (const [kind, ids] of [
  ['email', ['a@example.com', 'b@example.com', 'c@example.com', 'd@example.com', 'e@example.com', 'f@example.com', 'g@example.com']],
  ['mobile number', ['9123456780', '9123456781', '9123456782', '9123456783', '9123456784', '9123456785', '9123456786']],
  ['username', ['user_a', 'user_b', 'user_c', 'user_d', 'user_e', 'user_f', 'user_g']],
] as const) {
  test(`too many login attempts by ${kind} are stopped`, async ({ page }) => {
    clearRateLimits();
    let limitedAt = 0;
    for (let i = 0; i < ids.length; i++) {
      await login(page, ids[i], 'wrong-password-123');
      if (/too many/i.test(await appAlert(page).innerText())) {
        limitedAt = i + 1;
        break;
      }
    }
    // 5 tries a minute, the 6th is refused
    expect(limitedAt).toBe(6);
    clearRateLimits();
  });
}

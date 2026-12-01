import { test, expect } from '@playwright/test';
import { verifiedUser, clearRateLimits } from './helpers';

/** The public pages and the design tools still work with the new login. */
test.describe('existing features', () => {
  test.beforeAll(() => clearRateLimits());

  for (const p of ['/', '/templates', '/pricing', '/login']) {
    test(`public page ${p} opens without errors`, async ({ page }) => {
      const errors: string[] = [];
      page.on('pageerror', (e) => errors.push(e.message));
      const res = await page.goto(p);
      expect(res?.status()).toBeLessThan(400);
      await expect(page.locator('body')).toBeVisible();
      expect(errors).toEqual([]);
    });
  }

  test('a signed-in user can open the Studio, save a design and see it in My designs', async ({ page }) => {
    await verifiedUser(page);
    await expect(page.getByText('Opening the Studio…')).toHaveCount(0);

    // save through the same API the Studio uses (session cookie, no token)
    const saved = await page.evaluate(async () => {
      const r = await fetch('/api/projects', {
        method: 'POST',
        credentials: 'same-origin',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ title: 'E2E stamp', elementsJson: [] }),
      });
      return { status: r.status, body: await r.json() };
    });
    expect(saved.status).toBeLessThan(300);

    const list = await page.request.get('/api/projects');
    expect(list.status()).toBe(200);
    expect(JSON.stringify(await list.json())).toContain('E2E stamp');

    await page.goto('/dashboard');
    await expect(page.getByText('E2E stamp').first()).toBeVisible();

    for (const p of ['/interactive', '/ai-stamp-maker', '/ar-preview']) {
      await page.goto(p);
      await expect(page).toHaveURL(new RegExp(p));
    }
  });
});

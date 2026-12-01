import { test, expect } from '@playwright/test';

/** The account pages fit a phone screen: every field and button is visible without sideways scrolling. */
for (const p of ['/login?tab=register', '/login?tab=login', '/forgot-password', '/reset-password?token=x', '/verify-email']) {
  test(`account page ${p} fits a phone`, async ({ page }) => {
    await page.goto(p);
    await expect(page.locator('h2').first()).toBeVisible();
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(overflow).toBeLessThanOrEqual(1);
    for (const input of await page.locator('input:visible').all()) {
      // every input has a label
      const id = await input.getAttribute('id');
      expect(id, 'input without id').toBeTruthy();
      await expect(page.locator(`label[for="${id}"]`)).toHaveCount(1);
    }
  });
}

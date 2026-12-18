import { test, expect, type Page } from '@playwright/test';
import { verifiedUser, clearRateLimits } from './helpers';

const ARABIC = 'كار باينج زون ش.ذ.م.م - منطقة حرة';

test.beforeAll(() => clearRateLimits());

/** a first-visit guide may cover the page: close it like a user would (Escape) */
async function closeGuide(page: Page) {
  const guide = page.locator('[data-page-tour]');
  if (await guide.waitFor({ state: 'visible', timeout: 4000 }).then(() => true, () => false)) {
    await page.keyboard.press('Escape');
    await expect(guide).toHaveCount(0);
  }
}

test('Arabic text in a template is real text: it can be edited, and its letters are drawn joined', async ({ page }) => {
  await verifiedUser(page);

  // open the Car Buying Zone (Dubai) seal in the Studio
  await page.goto('/templates');
  await closeGuide(page);
  await page.getByPlaceholder(/^Search /).fill('Car Buying Zone Dubai');
  const card = page.locator('div', { has: page.getByText('38 MM Car Buying Zone Dubai Seal', { exact: true }) }).filter({ has: page.getByRole('button', { name: 'Studio' }) }).last();
  await card.getByRole('button', { name: 'Studio' }).click();
  await page.waitForURL('**/editor**');
  await closeGuide(page);

  // the Arabic name is a curved text laid out as ONE run along the arc (so the letters join)
  const arabic = page.locator('svg g#arc-top-arabic.cursor-grab');
  await expect(arabic).toBeVisible();
  await expect(arabic.locator('textPath')).toHaveText(ARABIC);
  await expect(arabic.locator('text')).toHaveCount(1);

  // click ON the letters (top of the arc: x 19 mm, y 19 − 14.2 mm) → the Text box shows the Arabic; change it
  const onLetters = await arabic.locator('text').evaluate((t) => {
    const m = (t as unknown as SVGGraphicsElement).getScreenCTM()!;
    const svg = (t as unknown as SVGGraphicsElement).ownerSVGElement!;
    const p = svg.createSVGPoint();
    p.x = 19;
    p.y = 19 - 14.2;
    const s = p.matrixTransform(m);
    return { x: s.x, y: s.y };
  });
  await page.mouse.click(onLetters.x, onLetters.y);
  const field = page.getByPlaceholder('Type your stamp text…');
  await expect(field).toHaveValue(ARABIC);
  await expect(field).toHaveAttribute('dir', 'auto'); // Arabic is typed right to left
  await field.fill('شركة الاختبار');
  await expect(arabic.locator('textPath')).toHaveText('شركة الاختبار');

  // English curved text keeps its letter-by-letter layout
  await expect(page.locator('svg g#arc-bottom.cursor-grab').locator('text')).toHaveCount('CAR BUYING ZONE L.L.C-FZ'.length);
});

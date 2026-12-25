// Ekran görüntüleri: SHOTS=1 npx playwright test shots
import { test } from '@playwright/test';
import { fixture, seed, MONDAY } from './helpers.mjs';

test.skip(!process.env.SHOTS, 'yalnızca SHOTS=1 ile');

const pages = [
  ['bugun-antrenman', async p => {}],
  ['bugun-gunluk', async p => p.locator('#home-seg [data-tab=daily]').click()],
  ['olcum', async p => p.locator('#nav-track').click()],
  ['duzenle', async p => p.locator('#nav-edit').click()],
  ['ayarlar', async p => p.locator('#nav-settings').click()],
];
for (const [name, go] of pages) {
  test(`ekran ${name}`, async ({ page }) => {
    await page.clock.setFixedTime(MONDAY);
    await seed(page, fixture('spor_v3.sample.json'));
    await page.goto('./');
    await page.locator('.bottom-nav').waitFor();
    await go(page);
    await page.waitForTimeout(300);
    await page.screenshot({ path: `screenshots/${process.env.SHOTS_PREFIX || ''}${name}.png` });
  });
}

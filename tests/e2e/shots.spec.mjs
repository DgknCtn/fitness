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
  ['antrenman-surerken', async p => {
    await p.getByRole('button', { name: '▶ Başlat' }).click();
    await p.locator('.ex-card').first().locator('.set-check').first().click();
  }],
  ['antrenman-ozet', async p => {
    await p.getByRole('button', { name: '▶ Başlat' }).click();
    const r = p.locator('.ex-card').first().locator('.set-row:not(.set-head)');
    await r.nth(0).locator('.set-inp').nth(0).fill('65');
    await r.nth(0).locator('.set-check').click();
    await p.getByRole('button', { name: '■ Bitir' }).click();
  }],
  ['gelisim-takvim', async p => { await p.locator('#nav-track').click(); await p.locator('#track-seg [data-tab=calendar]').click(); await p.getByRole('button', { name: 'Önceki ay' }).click(); }],
  ['gelisim-hareket', async p => { await p.locator('#nav-track').click(); await p.locator('#track-seg [data-tab=exercises]').click(); await p.locator('.ex-item-head').first().click(); }],
  ['gelisim-vucut', async p => { await p.locator('#nav-track').click(); await p.locator('#track-seg [data-tab=body]').click(); }],
  ['antrenman-cardio', async p => p.locator('.cardio').scrollIntoViewIfNeeded()],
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

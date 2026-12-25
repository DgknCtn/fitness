import { test, expect } from '@playwright/test';
import { fixture, seed, MONDAY } from './helpers.mjs';

async function start(page) {
  await page.clock.setFixedTime(MONDAY);
  await seed(page, fixture('spor_v3.sample.json'));
  await page.goto('./');
  await page.locator('.bottom-nav').waitFor();
}

test('yedek hatırlatması: hiç yedek yoksa çıkar, yedekleyince kaybolur', async ({ page }) => {
  await start(page);
  await expect(page.locator('#backup-nudge')).toContainText('Henüz yedek alınmadı');
  const dl = page.waitForEvent('download'); // paylaşım menüsü yoksa indirir
  await page.locator('#backup-nudge').getByRole('button', { name: 'Yedekle' }).click();
  expect((await dl).suggestedFilename()).toMatch(/^spor-yedek-\d{4}-\d{2}-\d{2}\.json$/);
  await expect(page.locator('#backup-nudge')).toHaveCount(0);
  await page.locator('#nav-settings').click();
  await expect(page.locator('#backup-age')).toContainText('Son yedek: bugün');
});

test('yedek hatırlatması: ertelenir ve yeniden açılışta da gizli kalır', async ({ page }) => {
  await start(page);
  await page.getByRole('button', { name: 'Yarın hatırlat' }).click();
  await expect(page.locator('#backup-nudge')).toHaveCount(0);
  await page.evaluate(() => window.__spor.flush());
  await page.reload();
  await page.locator('.bottom-nav').waitFor();
  await expect(page.locator('#backup-nudge')).toHaveCount(0);
});

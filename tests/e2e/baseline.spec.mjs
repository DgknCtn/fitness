import { test, expect } from '@playwright/test';
import { fixture, seed, MONDAY } from './helpers.mjs';

const firstSetRow = page => page.locator('.ex-card').first().locator('.set-row:not(.set-head)').first();

test.describe('örnek yedekle', () => {
  test.beforeEach(async ({ page }) => {
    await page.clock.setFixedTime(MONDAY);
    await seed(page, fixture('spor_v3.sample.json'));
  });

  test('set gir, ✓, yenile: veri duruyor', async ({ page }) => {
    await page.goto('./');
    await expect(page.locator('.ex-card').first()).toContainText('Test Chest Press');
    const row = firstSetRow(page);
    await row.locator('.set-inp').nth(0).fill('65');
    await row.locator('.set-inp').nth(1).fill('6');
    await row.locator('.set-check').click();
    await expect(firstSetRow(page)).toHaveClass(/done/);

    await page.reload();
    const row2 = firstSetRow(page);
    await expect(row2).toHaveClass(/done/);
    await expect(row2.locator('.set-inp').nth(0)).toHaveValue('65');
    await expect(row2.locator('.set-inp').nth(1)).toHaveValue('6');
  });

  test('boş set ✓: geçen seferin değerleriyle dolar', async ({ page }) => {
    await page.goto('./');
    await firstSetRow(page).locator('.set-check').click();
    await expect(firstSetRow(page).locator('.set-inp').nth(0)).toHaveValue('62.5');
    await expect(firstSetRow(page).locator('.set-inp').nth(1)).toHaveValue('6');
  });
});

test('eski workouts biçimi açılıyor', async ({ page }) => {
  await page.clock.setFixedTime(MONDAY);
  await seed(page, fixture('spor_v3.legacy-workouts.json'));
  await page.goto('./');
  await expect(page.locator('.ex-card').first()).toContainText('Eski Press');
});

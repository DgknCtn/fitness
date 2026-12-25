import { test, expect } from '@playwright/test';
import { fixture, seed, MONDAY } from './helpers.mjs';

const stored = page => page.evaluate(async () => { await window.__spor.flush(); return window.__spor.data(); });

async function start(page, when = MONDAY) {
  await page.clock.setFixedTime(when);
  await seed(page, fixture('spor_v3.sample.json'));
  await page.goto('./');
  await page.locator('.bottom-nav').waitFor();
  await page.locator('#nav-track').click();
}

test('takvim: geçmiş antrenman açılır ve düzenlenebilir', async ({ page }) => {
  await start(page);
  await page.locator('#track-seg [data-tab=calendar]').click();
  await page.getByRole('button', { name: 'Önceki ay' }).click();
  const day = page.locator('.cal-day[data-date="2026-11-30"]');
  await expect(day).toHaveClass(/has/);
  await expect(day).toContainText('PUSH');
  await day.click();
  await expect(page.locator('#page-home')).toBeVisible();
  await expect(page.locator('.day-tab.active')).toHaveAttribute('data-date', '2026-11-30');
  const c = page.locator('.ex-card', { hasText: 'Test Chest Press' });
  await expect(c).toHaveClass(/finished/);
  await c.locator('.ex-card-head').click();
  const r = c.locator('.set-row:not(.set-head)').first();
  await expect(r.locator('.set-inp').nth(0)).toHaveValue('62.5');
  await r.locator('.set-inp').nth(1).fill('7');
  await r.locator('.set-inp').nth(1).blur();
  const d = await stored(page);
  const st = d.sets.find(x => x.sessionId === 's_2026-11-30' && x.planItemId === 'x_press' && x.order === 0);
  expect(st.reps).toBe(7);
  await page.getByRole('button', { name: 'Bugüne dön' }).click();
  await expect(page.locator('.day-tab.active')).toHaveAttribute('data-date', '2026-12-07');
});

test('hareket grafiği: en ağır / 1RM / hacim ve rekorlar', async ({ page }) => {
  await start(page);
  await page.locator('#track-seg [data-tab=exercises]').click();
  await page.locator('.ex-item-head', { hasText: 'Test Chest Press' }).click();
  const det = page.locator('.ex-item-detail');
  await expect(det.locator('.pr-strip')).toContainText('62.5×6');
  await expect(det.locator('.pr-strip')).toContainText('76');  // 60 × (1 + 8/30)
  await det.getByRole('button', { name: 'Tümü' }).click();
  await expect(det.locator('svg')).toBeVisible();
  await det.getByRole('button', { name: 'Hacim' }).click();
  await expect(det.locator('.trend-foot')).toContainText('750 kg');
});

test('özet: haftalık set, kilo ortalaması', async ({ page }) => {
  await start(page, new Date('2026-12-02T20:00:00+03:00'));
  await expect(page.locator('#week-summary')).toContainText('antrenman');
  await expect(page.locator('#muscle-sets')).toContainText('Göğüs');
  await expect(page.locator('#weight-trend')).toContainText('kg');
});

test('CSV: setler formül enjeksiyonu olmadan iner', async ({ page }) => {
  await start(page);
  await page.locator('#nav-settings').click();
  const dl = page.waitForEvent('download');
  await page.locator('#csv-sets').click();
  const file = await dl;
  const text = await (await file.createReadStream()).toArray().then(b => Buffer.concat(b).toString('utf8'));
  expect(text.startsWith('﻿tarih;gün;hareket')).toBe(true);
  expect(text).toContain('2026-11-30;Push;Test Chest Press;1;çalışma;62,5;6');
});

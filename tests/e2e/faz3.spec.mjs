import { test, expect } from '@playwright/test';
import { fixture, seed, MONDAY } from './helpers.mjs';

const TUESDAY = new Date('2026-12-08T10:00:00+03:00');
const card = (page, name) => page.locator('.ex-card', { hasText: name });
const rows = (page, name) => card(page, name).locator('.set-row:not(.set-head)');
const stored = page => page.evaluate(async () => { await window.__spor.flush(); return window.__spor.data(); });
const setsOf = (d, date, itemId) => d.sets.filter(x => x.sessionId === 's_' + date && x.planItemId === itemId).sort((a, b) => a.order - b.order);

async function start(page, when = MONDAY, data = fixture('spor_v3.sample.json')) {
  await page.clock.setFixedTime(when);
  await seed(page, data);
  await page.goto('./');
  await page.locator('.bottom-nav').waitFor();
}

test('aynı set 1 dokunuş, farklı set 3 dokunuş', async ({ page }) => {
  await start(page);
  // 1 dokunuş: geçen seferle aynı
  await rows(page, 'Test Chest Press').nth(0).locator('.set-check').click();
  // 3 dokunuş: kg +, tekrar −, ✓
  const active = card(page, 'Test Chest Press').locator('.set-row.active');
  await active.getByRole('button', { name: 'kg +2.5' }).click();
  await active.getByRole('button', { name: 'tekrar −1' }).click();
  await active.locator('.set-check').click();
  const s = setsOf(await stored(page), '2026-12-07', 'x_press');
  expect(s.map(x => [x.kg, x.reps, x.done])).toEqual([[62.5, 6, true], [65, 5, true]]);
});

test('öneri: kg aynı, tekrar +1; Uygula boş setlere yazar', async ({ page }) => {
  await start(page);
  const c = card(page, 'Test Chest Press');
  await expect(c.locator('.sug')).toContainText('62.5 kg × 2×7');
  await expect(c.locator('.sug')).toContainText('Geçen sefer 6·6, her sette +1 tekrar');
  await c.locator('.sug-apply').click();
  await expect(rows(page, 'Test Chest Press').nth(0).locator('.set-inp').nth(1)).toHaveValue('7');
  await expect(rows(page, 'Test Chest Press').nth(1).locator('.set-inp').nth(0)).toHaveValue('62.5');
});

test('öneri: bütün setler üst sınırda → +2,5 kg', async ({ page }) => {
  await start(page, TUESDAY);
  await expect(card(page, 'Test Row').locator('.sug')).toContainText('57.5 kg × 2×6');
  await expect(card(page, 'Test Row').locator('.sug')).toContainText('Geçen sefer 2×8 tamam, +2,5 kg');
});

test('başlat / bitir: süre, set, hacim ve rekor özeti', async ({ page }) => {
  await start(page);
  await page.getByRole('button', { name: 'Başlat' }).click();
  await expect(page.locator('.wo-bar')).toContainText('Bitir');
  for (const j of [0, 1]) {
    const r = rows(page, 'Test Chest Press').nth(j);
    await r.locator('.set-inp').nth(0).fill('65');
    await r.locator('.set-inp').nth(1).fill('6');
    await r.locator('.set-check').click();
  }
  await page.getByRole('button', { name: 'Bitir' }).click();
  const sheet = page.locator('#sheet-body');
  await expect(sheet).toContainText('780 kg');
  await expect(sheet.locator('.sum-box').nth(1)).toContainText('2');
  await expect(sheet).toContainText('Test Chest Press');
  await expect(sheet).toContainText('ağırlık rekoru');
  await page.locator('#ses-note').fill('İyi gün');
  await page.locator('#sheet-save').click();
  const d = await stored(page);
  expect(d.sessions.find(x => x.id === 's_2026-12-07')).toMatchObject({ note: 'İyi gün', finishedAt: expect.any(Number) });
});

test('antrenman ortasında kapatıp açınca kalınan yerden sürer (sayaç dahil)', async ({ page }) => {
  await start(page);
  await page.getByRole('button', { name: 'Başlat' }).click();
  await rows(page, 'Test Chest Press').nth(0).locator('.set-check').click();
  await expect(page.locator('#rest-timer')).toHaveClass(/show/);
  await page.reload();
  await page.locator('.bottom-nav').waitFor();
  await expect(page.locator('.wo-bar')).toContainText('Bitir');
  await expect(rows(page, 'Test Chest Press').nth(0)).toHaveClass(/done/);
  await expect(page.locator('#rest-timer')).toHaveClass(/show/);
  await expect(card(page, 'Test Chest Press').locator('.set-row.active')).toHaveCount(1);
  // set geri alınınca sayaç durur
  await rows(page, 'Test Chest Press').nth(0).locator('.set-check').click();
  await expect(page.locator('#rest-timer')).not.toHaveClass(/show/);
});

test('süperset: sayaç ikinci hareketten sonra başlar', async ({ page }) => {
  await start(page, TUESDAY);
  const ss = page.locator('.superset');
  await expect(ss).toContainText('Test Hammer Curl');
  await expect(ss).toContainText('Test Reverse Curl');
  await rows(page, 'Test Hammer Curl').nth(0).locator('.set-inp').nth(0).fill('14');
  await rows(page, 'Test Hammer Curl').nth(0).locator('.set-inp').nth(1).fill('10');
  await rows(page, 'Test Hammer Curl').nth(0).locator('.set-check').click();
  await expect(page.locator('#rest-timer')).not.toHaveClass(/show/);
  await rows(page, 'Test Reverse Curl').nth(0).locator('.set-inp').nth(0).fill('20');
  await rows(page, 'Test Reverse Curl').nth(0).locator('.set-inp').nth(1).fill('10');
  await rows(page, 'Test Reverse Curl').nth(0).locator('.set-check').click();
  await expect(page.locator('#rest-timer')).toHaveClass(/show/);
});

test('salon: geçen sefer önce aynı salondan, yoksa diğerinden etiketiyle', async ({ page }) => {
  await start(page);
  await page.locator('.gym-chip').click();
  await page.locator('#sheet-body .edit-row', { hasText: 'MacFit' }).click();
  await expect(page.locator('.gym-chip')).toContainText('MacFit');
  const r = rows(page, 'Test Chest Press').nth(0);
  await r.locator('.set-inp').nth(0).fill('70');
  await r.locator('.set-inp').nth(1).fill('5');
  await r.locator('.set-check').click();
  // bir hafta sonra Akyurt'ta
  await page.clock.setFixedTime(new Date('2026-12-14T10:00:00+03:00'));
  await page.reload();
  await page.locator('.bottom-nav').waitFor();
  await page.locator('.gym-chip').click();
  await page.locator('#sheet-body .edit-row', { hasText: 'Akyurt' }).click();
  await expect(card(page, 'Test Chest Press').locator('.prev-hint')).toContainText('7 Ara, MacFit');
  await expect(card(page, 'Test Chest Press').locator('.sug')).toContainText('(MacFit)');
});

test('hareket değiştir: yalnızca o antrenman için', async ({ page }) => {
  await start(page);
  await card(page, 'Test Chest Press').locator('.ex-menu-btn').click();
  await page.locator('#swap-name').fill('Test Dumbbell Press');
  await page.getByRole('button', { name: 'Değiştir', exact: true }).click();
  await expect(page.locator('.ex-card').first()).toContainText('Test Dumbbell Press');
  await expect(page.locator('.ex-card-name', { hasText: /^Test Chest Press$/ })).toHaveCount(0);
  await expect(page.locator('.ex-card').first()).toContainText('Test Chest Press yerine');
  await page.locator('#nav-edit').click();
  await expect(page.locator('#workout-exercise-list')).toContainText('Test Chest Press');
});

test('ısınma seti ve RIR kaydedilir, ısınma öneriye girmez', async ({ page }) => {
  await start(page);
  const c = card(page, 'Test Chest Press');
  await c.getByRole('button', { name: 'RIR' }).first().waitFor({ state: 'attached' }).catch(() => {});
  await c.locator('.set-row.active .rir-chip', { hasText: '2' }).click();
  await c.locator('.set-row.active .set-check').click();
  await c.getByRole('button', { name: '+ Isınma' }).click();
  const s = setsOf(await stored(page), '2026-12-07', 'x_press');
  expect(s[0]).toMatchObject({ rir: 2, done: true });
  expect(s.some(x => x.kind === 'warmup')).toBe(true);
});

test('cardio: evdeki bisiklet tek dokunuş', async ({ page }) => {
  await start(page);
  await page.getByRole('button', { name: 'Ev bisikleti · 20 dk' }).click();
  await expect(page.locator('.cardio-row')).toContainText('20 dk');
  await page.getByRole('button', { name: '+ Cardio' }).click();
  await page.locator('#cardio-type .chip', { hasText: 'Koşu bandı' }).click();
  await page.locator('#c-min').fill('15');
  await page.locator('#c-km').fill('2,5');
  await page.locator('#sheet-save').click();
  await expect(page.locator('.cardio-row')).toHaveCount(2);
  await expect(page.locator('.cardio-row').nth(1)).toContainText('2.5 km');
});

test('antrenman sürerken ekran kilidi istenir', async ({ page }) => {
  await page.addInitScript(() => {
    window.__wl = 0;
    Object.defineProperty(navigator, 'wakeLock', { value: { request: async () => { window.__wl++; return { released: false, release: async () => {} }; } } });
  });
  await start(page);
  await page.getByRole('button', { name: 'Başlat' }).click();
  await expect.poll(() => page.evaluate(() => window.__wl)).toBeGreaterThan(0);
});

test('IndexedDB yazması bitmeden sayfa kapanırsa son set günlükten geri gelir', async ({ page }) => {
  await start(page);
  await page.evaluate(() => { globalThis.__sporFailWrites = true; });
  await rows(page, 'Test Chest Press').nth(0).locator('.set-check').click();
  await expect(page.locator('#save-error')).toBeVisible();
  expect(await page.evaluate(() => localStorage.getItem('spor_pending'))).toContain('"done":true');
  await page.reload(); // bayrak sıfırlanır: bu sefer yazma başarılı
  await page.locator('.bottom-nav').waitFor();
  await expect(rows(page, 'Test Chest Press').nth(0)).toHaveClass(/done/);
  await expect.poll(() => page.evaluate(async () => { await window.__spor.flush(); return localStorage.getItem('spor_pending'); })).toBeNull();
  const d = await stored(page);
  expect(setsOf(d, '2026-12-07', 'x_press')[0]).toMatchObject({ done: true, kg: 62.5, reps: 6 });
});

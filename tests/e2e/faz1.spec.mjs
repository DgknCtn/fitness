import { test, expect } from '@playwright/test';
import { fixture, seed, MONDAY } from './helpers.mjs';

const firstSetRow = page => page.locator('.ex-card').first().locator('.set-row:not(.set-head)').first();
const stored = page => page.evaluate(() => JSON.parse(localStorage.getItem('spor_v3')));

async function start(page, data = fixture('spor_v3.sample.json')) {
  await page.clock.setFixedTime(MONDAY);
  await seed(page, data);
  await page.goto('./');
}
async function importFile(page, obj) {
  await page.locator('#nav-settings').click();
  await page.locator('#page-settings input[type=file]').setInputFiles({
    name: 'yedek.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(obj)),
  });
}

test('H1: eksik yedek içe aktarılınca uygulama açılır, eski veri yedeklenir', async ({ page }) => {
  await start(page);
  const before = await page.evaluate(() => localStorage.getItem('spor_v3'));
  await importFile(page, { settings: {} });
  await page.waitForEvent('load');
  await expect(page.locator('#date-str')).not.toHaveText('YÜKLENİYOR...');
  expect(await page.evaluate(() => localStorage.getItem('spor_v3_backup'))).toBe(before);
});

test('H1: iç yapısı bozuk yedek reddedilir', async ({ page }) => {
  await start(page);
  const before = await page.evaluate(() => localStorage.getItem('spor_v3'));
  await importFile(page, { workoutTypes: { push: 'bozuk' }, days: {} });
  await expect(page.locator('#toast')).toContainText('Hata');
  expect(await page.evaluate(() => localStorage.getItem('spor_v3'))).toBe(before);
});

test('H2: okunamayan kayıt saklanır, kurtarma ekranı çıkar, üstüne yazılmaz', async ({ page }) => {
  await start(page, '{bozuk json');
  await expect(page.locator('#recovery')).toBeVisible();
  const keys = await page.evaluate(() => Object.keys(localStorage));
  const ck = keys.find(k => k.startsWith('spor_v3_corrupt_'));
  expect(ck).toBeTruthy();
  expect(await page.evaluate(k => localStorage.getItem(k), ck)).toBe('{bozuk json');
  expect(await page.evaluate(() => localStorage.getItem('spor_v3'))).toBe('{bozuk json');
});

test('H3: depolama hatası kalıcı uyarı gösterir', async ({ page }) => {
  await start(page);
  await page.evaluate(() => {
    const orig = Storage.prototype.setItem;
    Storage.prototype.setItem = function (k, v) {
      if (k === 'spor_v3') throw new DOMException('dolu', 'QuotaExceededError');
      return orig.call(this, k, v);
    };
  });
  await firstSetRow(page).locator('.set-check').click();
  await expect(page.locator('#save-error')).toBeVisible();
  await expect(page.locator('#save-error button')).toContainText('Dışa aktar');
});

test('H4: Geri al yalnızca kendi işlemini geri alır', async ({ page }) => {
  await start(page);
  await page.locator('#nav-track').click();
  await page.locator('.measure-entry').first().click();
  await page.locator('#sheet-body .big-btn.danger').click();
  await expect(page.locator('#toast')).toContainText('Ölçüm silindi');
  await page.locator('#nav-home').click();
  await firstSetRow(page).locator('.set-inp').nth(0).fill('70');
  await page.locator('.toast-undo').click();
  const d = await stored(page);
  expect(d.measurements).toHaveLength(3);
  expect(d.workoutLogs.x_press.find(e => e.date === '2026-12-07').sets[0].kg).toBe('70');
});

test('H5: programdan silinen hareketin geçmişi Arşiv başlığında görünür', async ({ page }) => {
  const data = fixture('spor_v3.sample.json');
  data.workoutLogs.x_gone = [{ date: '2026-11-01', weight: 40, sets: [{ kg: '40', reps: '8', done: true }] }];
  data.workoutLogs.x_ham = [{ date: '2026-12-01', weight: 14, sets: [{ kg: '14', reps: '10', done: true }] }];
  await start(page, data);
  await page.locator('#nav-edit').click();
  await page.locator('#workout-day-tabs .chip', { hasText: /^Pull$/ }).click();
  // Yalnızca bu günde olan hareket → Arşiv
  await page.locator('#workout-exercise-list .edit-row', { hasText: 'Test Hammer Curl' }).click();
  await page.locator('#sheet-body .big-btn.danger').click();
  // Başka günde de olan hareket → geçmişi o grupta kalır
  await page.locator('#workout-exercise-list .edit-row', { hasText: 'Test Row' }).click();
  await page.locator('#sheet-body .big-btn.danger').click();
  expect((await stored(page)).archivedExercises.x_ham.name).toBe('Test Hammer Curl');
  await page.locator('#nav-track').click();
  const arsiv = page.locator('.ex-acc', { hasText: 'ARŞİV' });
  await arsiv.locator('.ex-acc-head').click();
  await expect(arsiv).toContainText('Test Hammer Curl');
  await expect(arsiv).toContainText('Silinmiş hareket');
  await expect(arsiv).not.toContainText('Test Row');
  const pull = page.locator('.ex-acc', { hasText: 'PULL 2 + LEGS' });
  await pull.locator('.ex-acc-head').click();
  await pull.locator('.ex-item-head', { hasText: 'Test Row' }).click();
  await expect(pull).toContainText('55 kg');
});

test('H6: ad değişince diğer günlerde de değiştir seçeneği', async ({ page }) => {
  await start(page);
  await page.locator('#nav-edit').click();
  await page.locator('#workout-exercise-list .edit-row', { hasText: 'Test Lateral Raise' }).click();
  await page.locator('#ex-name').fill('Test Lateral Raise DB');
  await expect(page.locator('#ex-rename-all')).toBeVisible();
  await expect(page.locator('#ex-rename-all')).toBeChecked();
  await page.locator('#sheet-save').click();
  const d = await stored(page);
  expect(d.workoutTypes.legs.find(e => e.id === 'x_lat2').name).toBe('Test Lateral Raise DB');
});

test('H7: takviye silinince tik yanındakine kaymaz', async ({ page }) => {
  const data = fixture('spor_v3.sample.json');
  data.checks['2026-12-07'] = { ts1_1: 1 }; // Test Kreatin işaretli
  await start(page, data);
  await page.locator('#nav-edit').click();
  await page.locator('.edit-tabs .edit-tab', { hasText: 'ZAMANLAMA' }).click();
  await page.locator('#schedule-edit-list .edit-row', { hasText: 'Sabah Supplement' }).click();
  await page.locator('#pills-editor .pill-editor-row').first().locator('.pill-del-btn').click();
  await page.locator('#sheet-save').click();
  await page.locator('#nav-home').click();
  await page.locator('#home-seg [data-tab=daily]').click();
  await expect(page.locator('#day-content .pill', { hasText: 'Test Kreatin' })).toHaveClass(/done/);
  await expect(page.locator('#day-content .pill', { hasText: 'Test Vitamin' })).toHaveCount(0);
});

test('H8: tamamlanmamış setin kg değeri en ağır set sayılmaz', async ({ page }) => {
  await start(page);
  await firstSetRow(page).locator('.set-inp').nth(0).fill('200');
  const d = await stored(page);
  expect(d.workoutLogs.x_press.find(e => e.date === '2026-12-07').weight).toBeNull();
});

test('H9: sayı olmayan ve aralık dışı giriş reddedilir', async ({ page }) => {
  await start(page);
  const kg = firstSetRow(page).locator('.set-inp').nth(0);
  await kg.fill('abc');
  await expect(kg).toHaveClass(/invalid/);
  await firstSetRow(page).locator('.set-inp').nth(1).fill('9999');
  await expect(firstSetRow(page).locator('.set-inp').nth(1)).toHaveClass(/invalid/);
  const d = await stored(page);
  const e = (d.workoutLogs.x_press || []).find(x => x.date === '2026-12-07');
  expect(!e || (!e.sets[0].kg && !e.sets[0].reps)).toBe(true);
});

test('eklenen set silinebilir', async ({ page }) => {
  await start(page);
  const card = page.locator('.ex-card').first();
  await card.locator('.set-add').click();
  await expect(card.locator('.set-row:not(.set-head)')).toHaveCount(3);
  await card.locator('.set-del').click();
  await expect(page.locator('.ex-card').first().locator('.set-row:not(.set-head)')).toHaveCount(2);
});

test('PNG ikonlar ve apple-touch-icon', async ({ page, request }) => {
  await start(page);
  await expect(page.locator('link[rel=apple-touch-icon]')).toHaveAttribute('href', /180/);
  const man = await (await request.get('manifest.json')).json();
  expect(man.id).toBe('/spor-programi');
  expect(man.scope).toBe('./');
  for (const s of ['192', '512']) expect(man.icons.some(i => i.sizes === `${s}x${s}` && i.type === 'image/png')).toBe(true);
  expect(man.icons.some(i => i.purpose === 'maskable' && i.type === 'image/png')).toBe(true);
  for (const f of ['icon-180.png', 'icon-192.png', 'icon-512.png', 'icon-maskable-512.png'])
    expect((await request.get(f)).status()).toBe(200);
});

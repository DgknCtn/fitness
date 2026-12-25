import { test, expect } from '@playwright/test';
import { fixture, seed, MONDAY } from './helpers.mjs';

const SCREENS = [
  ['antrenman', async () => {}],
  ['antrenman-aktif', async p => { await p.getByRole('button', { name: 'Başlat' }).click(); }],
  ['gunluk', async p => p.locator('#home-seg [data-tab=daily]').click()],
  ['beslenme', async p => p.locator('#home-seg [data-tab=food]').click()],
  ['gelisim-ozet', async p => p.locator('#nav-track').click()],
  ['gelisim-takvim', async p => { await p.locator('#nav-track').click(); await p.locator('#track-seg [data-tab=calendar]').click(); }],
  ['gelisim-hareket', async p => { await p.locator('#nav-track').click(); await p.locator('#track-seg [data-tab=exercises]').click(); await p.locator('.ex-item-head').first().click(); }],
  ['gelisim-vucut', async p => { await p.locator('#nav-track').click(); await p.locator('#track-seg [data-tab=body]').click(); }],
  ['duzenle', async p => p.locator('#nav-edit').click()],
  ['duzenle-zamanlama', async p => { await p.locator('#nav-edit').click(); await p.locator('#edit-tabs [data-tab=schedule], .edit-tab', { hasText: 'ZAMANLAMA' }).first().click(); }],
  ['ayarlar', async p => p.locator('#nav-settings').click()],
];

async function open(page, go) {
  await page.clock.setFixedTime(MONDAY);
  await seed(page, fixture('spor_v3.sample.json'));
  await page.goto('./');
  await page.locator('.bottom-nav').waitFor();
  await go(page);
  await page.waitForTimeout(150);
}

for (const width of [360, 390, 430]) {
  test.describe(`${width}px`, () => {
    test.use({ viewport: { width, height: 844 } });
    for (const [name, go] of SCREENS) {
      test(`taşma yok: ${name}`, async ({ page }) => {
        await open(page, go);
        const over = await page.evaluate(() => {
          const W = document.documentElement.clientWidth;
          const bad = [];
          for (const el of document.querySelectorAll('.page.active *')) {
            const r = el.getBoundingClientRect();
            if (!r.width || getComputedStyle(el).visibility === 'hidden') continue;
            // yatay kaydırılan şeritlerin (gün sekmeleri, metrik sekmeleri) içi sayılmaz
            if (el.closest('.day-tabs, .metric-tabs, .chips')) continue;
            if (r.right > W + 1 || r.left < -1) bad.push(`${el.tagName.toLowerCase()}.${[...el.classList].join('.')} ${Math.round(r.left)}..${Math.round(r.right)}`);
          }
          return { scroll: document.scrollingElement.scrollWidth > W, bad: bad.slice(0, 5) };
        });
        expect(over.bad).toEqual([]);
        expect(over.scroll).toBe(false);
      });
    }
  });
}

test.describe('dokunma alanı', () => {
  for (const [name, go] of SCREENS) {
    test(`44×44: ${name}`, async ({ page }) => {
      await open(page, go);
      const small = await page.evaluate(() => {
        const out = [];
        const sel = 'button, a[href], input:not([type=hidden]):not(.visually-hidden), select, textarea, [role=button], label.big-btn';
        for (const el of document.querySelectorAll(sel)) {
          const r = el.getBoundingClientRect();
          if (!r.width || !r.height) continue;
          const cs = getComputedStyle(el);
          if (cs.visibility === 'hidden' || cs.display === 'none') continue;
          if (el.closest('.overlay:not(.open), .sheet:not(.open)')) continue;
          // görünür alan küçükse ::after ile büyütülmüş olabilir: elementin dokunma kutusu
          const after = getComputedStyle(el, '::after');
          let h = r.height, w = r.width;
          if (after.content !== 'none' && after.position === 'absolute') {
            h += Math.max(0, -parseFloat(after.top || '0')) + Math.max(0, -parseFloat(after.bottom || '0'));
            w += Math.max(0, -parseFloat(after.left || '0')) + Math.max(0, -parseFloat(after.right || '0'));
          }
          if (h < 43.5 || w < 43.5) out.push(`${el.tagName.toLowerCase()}.${[...el.classList].join('.')} "${(el.getAttribute('aria-label') || el.textContent || '').trim().slice(0, 20)}" ${Math.round(w)}×${Math.round(h)}`);
        }
        return out;
      });
      expect(small).toEqual([]);
    });
  }
});

test('input yazısı en az 16px', async ({ page }) => {
  for (const [, go] of SCREENS) {
    await open(page, go);
    const bad = await page.evaluate(() => [...document.querySelectorAll('input, select, textarea')]
      .filter(el => el.getBoundingClientRect().width && parseFloat(getComputedStyle(el).fontSize) < 16)
      .map(el => `${el.id || el.className} ${getComputedStyle(el).fontSize}`));
    expect(bad).toEqual([]);
  }
});

test('sabah antrenmanı: şablon oluşur, gün sabaha alınınca zamanlama 07:00 olur', async ({ page }) => {
  await open(page, async p => {
    await p.locator('#nav-edit').click();
    await p.locator('.edit-tab', { hasText: 'ZAMANLAMA' }).first().click();
  });
  await page.locator('#sched-tab-train_am').click();
  await page.locator('#make-morning').click();
  await expect(page.locator('#schedule-edit-list .edit-row').first()).toBeVisible();
  await page.locator('#nav-home').click();
  await page.locator('#home-seg [data-tab=daily]').click();
  await page.locator('.slot-switch [data-slot=am]').click();
  await expect(page.locator('.t-item', { hasText: 'Antrenman' }).first().locator('.t-time')).toHaveText('07:00');
  await page.locator('.slot-switch [data-slot=pm]').click();
  await expect(page.locator('.t-item', { hasText: 'Antrenman' }).first().locator('.t-time')).not.toHaveText('07:00');
});

test('tehlikeli bölge: onaysız sıfırlamaz, onayla yedek iner ve sıfırlar', async ({ page }) => {
  await open(page, p => p.locator('#nav-settings').click());
  await page.locator('#reset-all').click();
  await page.locator('#sheet-save').click();
  await expect(page.locator('#toast')).toContainText('Onay');
  let d = await page.evaluate(async () => { await window.__spor.flush(); return window.__spor.data(); });
  expect(d.measurements.length).toBe(3);
  await page.locator('#reset-ok').check();
  const dl = page.waitForEvent('download');
  await page.locator('#sheet-save').click();
  expect((await dl).suggestedFilename()).toMatch(/^spor-yedek-sifirlama-oncesi-/);
  await expect.poll(async () => (await page.evaluate(async () => { await window.__spor.flush(); return window.__spor.data(); })).measurements.length).toBe(0);
});

test('hareket azaltma tercihi: animasyon yok', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await open(page, async () => {});
  const dur = await page.evaluate(() => getComputedStyle(document.querySelector('.toast')).transitionDuration);
  expect(parseFloat(dur)).toBeLessThan(0.02);
});

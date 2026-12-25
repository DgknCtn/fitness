import { test, expect } from '@playwright/test';

test.use({ serviceWorkers: 'allow' });

test('service worker ile uçak modunda açılıyor', async ({ page, context }) => {
  await page.goto('./');
  await page.evaluate(async () => { await navigator.serviceWorker.ready; });
  await page.reload(); // SW sayfayı kontrol etsin
  await expect.poll(() => page.evaluate(() => !!navigator.serviceWorker.controller)).toBe(true);
  await context.setOffline(true);
  await page.reload();
  await expect(page.locator('#date-str')).not.toHaveText('YÜKLENİYOR...');
  await expect(page.locator('.bottom-nav')).toBeVisible();
  await context.setOffline(false);
});

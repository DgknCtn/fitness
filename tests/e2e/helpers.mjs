import { readFileSync } from 'node:fs';

export const fixture = name => JSON.parse(readFileSync(new URL(`../fixtures/${name}`, import.meta.url), 'utf8'));

// Sayfa her açıldığında değil, yalnızca ilk açılışta veri yükle (yenileme testleri için)
export async function seed(page, data) {
  await page.addInitScript(json => {
    if (!sessionStorage.getItem('__seeded')) {
      localStorage.clear();
      if (json) localStorage.setItem('spor_v3', json);
      sessionStorage.setItem('__seeded', '1');
    }
  }, data == null ? null : (typeof data === 'string' ? data : JSON.stringify(data)));
}

// 7 Aralık 2026 Pazartesi → varsayılan Push günü
export const MONDAY = new Date('2026-12-07T10:00:00+03:00');

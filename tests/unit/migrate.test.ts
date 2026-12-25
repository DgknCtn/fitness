import 'fake-indexeddb/auto';
import { describe, it, expect, beforeEach } from 'vitest';
import { readFileSync } from 'node:fs';
import { SporDB } from '../../src/db/db';
import { boot, V3_KEY } from '../../src/db/migrate';
import { countV4 } from '../../src/domain/convert';
import { countLegacy, normalizeLegacy } from '../../src/domain/legacy';
import { parseBackup, makeBackup } from '../../src/db/backup';

const raw = (n: string) => readFileSync(new URL(`../fixtures/${n}`, import.meta.url), 'utf8');

class MemStorage implements Storage {
  m = new Map<string, string>();
  get length() { return this.m.size; }
  clear() { this.m.clear(); }
  getItem(k: string) { return this.m.has(k) ? this.m.get(k)! : null; }
  key(i: number) { return [...this.m.keys()][i] ?? null; }
  removeItem(k: string) { this.m.delete(k); }
  setItem(k: string, v: string) { this.m.set(k, String(v)); }
}

let n = 0;
let db: SporDB, ls: MemStorage;
beforeEach(() => { db = new SporDB('test' + (n++)); ls = new MemStorage(); });

describe('localStorage → IndexedDB', () => {
  it('sayılar eşit, eski kayıt silinmez', async () => {
    const text = raw('spor_v3.sample.json');
    ls.setItem(V3_KEY, text);
    const r = await boot(db, ls);
    expect(r.kind).toBe('ok');
    if (r.kind !== 'ok') return;
    expect(countV4(r.data)).toEqual(countLegacy(normalizeLegacy(JSON.parse(text))));
    expect(ls.getItem(V3_KEY)).toBe(text);
    expect((await db.meta.get('v3Raw'))?.value).toBe(text);
  });

  it('ikinci kez çalışınca kayıt çoğalmaz', async () => {
    ls.setItem(V3_KEY, raw('spor_v3.sample.json'));
    await boot(db, ls);
    const a = { sessions: await db.sessions.count(), sets: await db.sets.count(), ex: await db.exercises.count() };
    await db.meta.delete('migratedFromV3'); // bayrak kaybolsa bile
    await boot(db, ls);
    await boot(db, ls);
    expect({ sessions: await db.sessions.count(), sets: await db.sets.count(), ex: await db.exercises.count() }).toEqual(a);
  });

  it('bayrak varsa localStorage tekrar okunmaz', async () => {
    ls.setItem(V3_KEY, raw('spor_v3.sample.json'));
    await boot(db, ls);
    await db.sets.clear();
    await boot(db, ls);
    expect(await db.sets.count()).toBe(0);
  });

  it('bozuk kayıt: kurtarma, kopya saklanır, hiçbir şey yazılmaz', async () => {
    ls.setItem(V3_KEY, '{bozuk');
    const r = await boot(db, ls);
    expect(r).toEqual({ kind: 'corrupt', raw: '{bozuk' });
    const copies = [...ls.m.keys()].filter(k => k.startsWith('spor_v3_corrupt_'));
    expect(copies).toHaveLength(1);
    await boot(db, ls);
    expect([...ls.m.keys()].filter(k => k.startsWith('spor_v3_corrupt_'))).toHaveLength(1);
    expect(await db.settings.count()).toBe(0);
    expect(ls.getItem(V3_KEY)).toBe('{bozuk');
  });

  it('ilk kurulum varsayılan programla açılır', async () => {
    const r = await boot(db, ls);
    expect(r.kind === 'ok' && r.data.templates.length).toBe(5);
  });

  it('çok eski tik anahtarları taşınır', async () => {
    const p = JSON.parse(raw('spor_v3.legacy-workouts.json'));
    ls.setItem(V3_KEY, JSON.stringify(p));
    ls.setItem('pill_2026-10-05_meal_x', '1');
    const r = await boot(db, ls);
    expect(r.kind === 'ok' && r.data.checks.map(c => c.id)).toEqual(['2026-10-05|meal_x']);
  });
});

describe('yedek', () => {
  it('v4 yedek geri okunur', async () => {
    ls.setItem(V3_KEY, raw('spor_v3.sample.json'));
    const r = await boot(db, ls);
    if (r.kind !== 'ok') throw new Error();
    const back = parseBackup(JSON.stringify(makeBackup(r.data)));
    expect(back.ok && countV4(back.data)).toEqual(countV4(r.data));
  });
  it('eski spor_v3 yedeği içe aktarılabilir', () => {
    const b = parseBackup(raw('spor_v3.sample.json'));
    expect(b.ok && b.legacy).toBe(true);
  });
  it('eksik eski yedek tamamlanır', () => {
    const b = parseBackup('{"settings":{}}');
    expect(b.ok && b.data.templates.length).toBe(5);
  });
  it('bozuk yedek reddedilir', () => {
    expect(parseBackup('{"workoutTypes":{"push":"x"}}').ok).toBe(false);
    expect(parseBackup('{"schemaVersion":4,"data":{}}').ok).toBe(false);
    expect(parseBackup('{"schemaVersion":99,"data":{}}')).toMatchObject({ ok: false, error: expect.stringContaining('daha yeni') });
  });
});

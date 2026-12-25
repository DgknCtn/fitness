// localStorage `spor_v3` → IndexedDB. Tek sefer çalışır; kimlikler deterministik olduğu için
// tekrar çalışsa da kayıt çoğalmaz. Eski kayıt SİLİNMEZ.
import type { DataV4, TableName } from '../domain/types';
import { TABLES } from '../domain/types';
import type { SporDB } from './db';
import { isObj, normalizeLegacy, countLegacy, defaultLegacy, type Legacy } from '../domain/legacy';
import { convertLegacy, countV4 } from '../domain/convert';
import { stamp } from '../domain/dates';

export const V3_KEY = 'spor_v3';

export type BootResult =
  | { kind: 'ok'; data: DataV4 }
  | { kind: 'corrupt'; raw: string };

export interface MigrationInfo {
  at: number;
  fresh?: boolean;
  before?: ReturnType<typeof countLegacy>;
  after?: ReturnType<typeof countV4>;
}

export async function readAll(db: SporDB): Promise<DataV4> {
  const out = {} as Record<TableName, unknown[]>;
  for (const t of TABLES) out[t] = await db.table(t).toArray();
  return out as unknown as DataV4;
}

export async function writeAll(db: SporDB, data: DataV4, clear: boolean) {
  for (const t of TABLES) {
    if (clear) await db.table(t).clear();
    await db.table(t).bulkPut(data[t] as never[]);
  }
}

/** Okunamayan kaydın kopyasını sakla (aynısı zaten saklıysa tekrar yazma) */
export function saveCorruptCopy(storage: Storage, raw: string) {
  const prefix = V3_KEY + '_corrupt_';
  for (let i = 0; i < storage.length; i++) {
    const k = storage.key(i);
    if (k && k.startsWith(prefix) && storage.getItem(k) === raw) return;
  }
  try { storage.setItem(prefix + stamp(), raw); } catch { /* depolama dolu: ham kayıt zaten yerinde */ }
}

/** checks alanı olmayan çok eski kayıtlarda tikler ayrı anahtarlardaydı (pill_<tarih>_<anahtar>) */
function collectOldPillKeys(storage: Storage): Legacy {
  const checks: Legacy = {};
  for (let i = 0; i < storage.length; i++) {
    const k = storage.key(i);
    const m = k && k.match(/^pill_(\d{4}-\d{2}-\d{2})_(.+)$/);
    if (m && storage.getItem(k!) === '1') (checks[m[1]] = checks[m[1]] || {})[m[2]] = 1;
  }
  return checks;
}

export async function migrateLegacyObject(db: SporDB, legacy: Legacy, raw: string | null, clear: boolean) {
  const norm = normalizeLegacy(legacy);
  const before = countLegacy(norm);
  const data = convertLegacy(norm);
  const after = countV4(data);
  await db.transaction('rw', [...TABLES.map(t => db.table(t)), db.meta], async () => {
    await writeAll(db, data, clear);
    if (raw != null) await db.meta.put({ key: 'v3Raw', value: raw });
    await db.meta.put({ key: 'migratedFromV3', value: { at: Date.now(), before, after } satisfies MigrationInfo });
  });
  return { before, after };
}

export async function boot(db: SporDB, storage: Storage): Promise<BootResult> {
  const done = await db.meta.get('migratedFromV3');
  if (!done) {
    const raw = storage.getItem(V3_KEY);
    if (raw != null) {
      let parsed: unknown;
      try { parsed = JSON.parse(raw); } catch { parsed = undefined; }
      if (!isObj(parsed)) {
        saveCorruptCopy(storage, raw);
        return { kind: 'corrupt', raw };
      }
      if (!parsed.checks) parsed.checks = collectOldPillKeys(storage);
      await migrateLegacyObject(db, parsed, raw, false);
    } else if ((await db.settings.count()) === 0) {
      await startFresh(db);
    } else {
      await db.meta.put({ key: 'migratedFromV3', value: { at: Date.now() } });
    }
  }
  return { kind: 'ok', data: await readAll(db) };
}

/** İlk kurulum ya da kurtarma ekranında "boş başla": varsayılan program */
export async function startFresh(db: SporDB) {
  const data = convertLegacy(normalizeLegacy(defaultLegacy()));
  await db.transaction('rw', [...TABLES.map(t => db.table(t)), db.meta], async () => {
    await writeAll(db, data, true);
    await db.meta.put({ key: 'migratedFromV3', value: { at: Date.now(), fresh: true } satisfies MigrationInfo });
  });
}

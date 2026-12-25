// Dışa / içe aktarma. Yeni yedeklerde schemaVersion var; schemaVersion yoksa dosya eski spor_v3 kabul edilir.
import type { BackupV4, DataV4 } from '../domain/types';
import { SCHEMA_VERSION, TABLES } from '../domain/types';
import { isObj, validateLegacy, normalizeLegacy } from '../domain/legacy';
import { convertLegacy } from '../domain/convert';

export function makeBackup(data: DataV4): BackupV4 {
  return { app: 'spor', schemaVersion: SCHEMA_VERSION, exportedAt: new Date().toISOString(), data };
}

function validateV4(p: Record<string, unknown>): string | null {
  if (typeof p.schemaVersion !== 'number') return 'Yedek sürümü okunamadı';
  if (p.schemaVersion > SCHEMA_VERSION) return 'Bu yedek uygulamanın daha yeni bir sürümünden; önce uygulamayı güncelle';
  const d = p.data;
  if (!isObj(d)) return 'Yedekte veri yok';
  for (const t of TABLES) {
    if (!Array.isArray(d[t])) return `Yedekte "${t}" bozuk`;
    if (!(d[t] as unknown[]).every(r => isObj(r) && typeof (r as { id?: unknown }).id === 'string')) return `Yedekte "${t}" kayıtları bozuk`;
  }
  if ((d.settings as unknown[]).length !== 1) return 'Yedekte ayarlar bozuk';
  if (!(d.templates as unknown[]).every(t => Array.isArray((t as { items?: unknown }).items))) return 'Yedekte program bozuk';
  if (!(d.sets as unknown[]).every(s => typeof (s as { sessionId?: unknown }).sessionId === 'string')) return 'Yedekte setler bozuk';
  return null;
}

export type ParsedBackup = { ok: true; data: DataV4; legacy: boolean } | { ok: false; error: string };

export function parseBackup(text: string): ParsedBackup {
  let p: unknown;
  try { p = JSON.parse(text); } catch { return { ok: false, error: 'Dosya okunamadı (geçersiz JSON)' }; }
  if (!isObj(p)) return { ok: false, error: 'Geçersiz yedek dosyası' };
  if ('schemaVersion' in p) {
    const err = validateV4(p);
    return err ? { ok: false, error: err } : { ok: true, data: p.data as DataV4, legacy: false };
  }
  const err = validateLegacy(p);
  if (err) return { ok: false, error: err };
  if (!p.checks) p.checks = {};
  return { ok: true, data: convertLegacy(normalizeLegacy(p)), legacy: true };
}

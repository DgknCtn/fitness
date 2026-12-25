// Bellekteki durum + kayıt bazlı kalıcı yazma.
// Arayüz eşzamanlı okur; her değişiklik ilgili kaydı IndexedDB'ye sırayla yazar.
// Yazma başarısız olursa veri bellekte kalır, kalıcı uyarı gösterilir, sonraki yazmada yeniden denenir.
import { useEffect, useState } from 'preact/hooks';
import type {
  DataV4, Exercise, Template, Session, SetLog, CardioLog, ScheduleItem, Meal, Check, Measurement,
  Settings, TableName, TypeKey,
} from '../domain/types';
import { TABLES } from '../domain/types';
import type { SporDB } from './db';
import { writeAll } from './migrate';

export interface State {
  exercises: Record<string, Exercise>;
  templates: Record<TypeKey, Template>;
  sessions: Record<string, Session>;
  sets: Record<string, SetLog>;
  cardio: Record<string, CardioLog>;
  schedule: Record<string, ScheduleItem>;
  meals: Record<string, Meal>;
  checks: Record<string, Check>;
  measurements: Record<string, Measurement>;
  settings: Record<string, Settings>;
}
type Row<T extends TableName> = State[T][keyof State[T]];

let db: SporDB | null = null;
let state: State = emptyState();
let version = 0;
const listeners = new Set<() => void>();

export const ui = { saveError: false, version: 0 };

function emptyState(): State {
  const s = {} as Record<TableName, Record<string, unknown>>;
  for (const t of TABLES) s[t] = {};
  return s as unknown as State;
}

export function fromData(d: DataV4): State {
  const s = emptyState() as unknown as Record<TableName, Record<string, { id: string }>>;
  for (const t of TABLES) for (const r of d[t] as { id: string }[]) s[t][r.id] = r;
  return s as unknown as State;
}
export function toData(s: State = state): DataV4 {
  const d = {} as Record<TableName, unknown[]>;
  for (const t of TABLES) d[t] = Object.values(s[t]);
  return d as unknown as DataV4;
}

export function initStore(database: SporDB | null, data: DataV4) {
  db = database;
  state = fromData(data);
  replayJournal();
  notify();
}

export const getState = () => state;
export const getVersion = () => version;
export const settings = () => state.settings.app;

let scheduled = false;
function notify() {
  version++;
  if (scheduled) return;
  scheduled = true;
  queueMicrotask(() => { scheduled = false; listeners.forEach(l => l()); });
}
export function subscribe(fn: () => void) { listeners.add(fn); return () => { listeners.delete(fn); }; }

/** Bileşen her değişiklikte yeniden çizilir */
export function useStore(): State {
  const [, setV] = useState(version);
  useEffect(() => subscribe(() => setV(version)), []);
  return state;
}

// ── Yazma kuyruğu ──
const dirty = new Set<string>(); // "tablo|id"
let chain: Promise<void> = Promise.resolve();
const errListeners = new Set<(on: boolean) => void>();
export function onSaveError(fn: (on: boolean) => void) { errListeners.add(fn); return () => { errListeners.delete(fn); }; }
function setSaveError(on: boolean) {
  if (ui.saveError === on) return;
  ui.saveError = on;
  errListeners.forEach(f => f(on));
}

// ── Günlük: IndexedDB işlemi bitmeden sayfa kapanırsa son yazma kaybolmasın ──
// Bekleyen kayıtlar senkron olarak localStorage'a da yazılır; IndexedDB onaylayınca silinir.
export const JOURNAL_KEY = 'spor_pending';
const ls = () => { try { return globalThis.localStorage ?? null; } catch { return null; } };
let journal: Record<string, unknown> = {};
function saveJournal() {
  const st = ls();
  if (!st) return;
  try {
    if (Object.keys(journal).length) st.setItem(JOURNAL_KEY, JSON.stringify(journal));
    else st.removeItem(JOURNAL_KEY);
  } catch { /* kota dolu: IndexedDB yine de yazılıyor */ }
}
function replayJournal() {
  const st = ls();
  const raw = st?.getItem(JOURNAL_KEY);
  if (!raw) return;
  let j: Record<string, unknown>;
  try { j = JSON.parse(raw); } catch { st!.removeItem(JOURNAL_KEY); return; }
  for (const [key, rec] of Object.entries(j)) {
    const [t, id] = key.split('|') as [TableName, string];
    if (!(t in state)) continue;
    const table = state[t] as Record<string, unknown>;
    if (rec) table[id] = rec; else delete table[id];
    schedule(t, id);
  }
}

function schedule(table: TableName, id: string) {
  const key = `${table}|${id}`;
  dirty.add(key);
  journal[key] = (state[table] as Record<string, unknown>)[id] ?? null;
  saveJournal();
  chain = chain.then(flushDirty);
}

async function flushDirty() {
  if (!db || !dirty.size) return;
  const items = [...dirty];
  try {
    if ((globalThis as { __sporFailWrites?: boolean }).__sporFailWrites) throw new DOMException('test', 'QuotaExceededError');
    await db.transaction('rw', TABLES.map(t => db!.table(t)), async () => {
      for (const key of items) {
        const [t, id] = key.split('|') as [TableName, string];
        const rec = (state[t] as Record<string, unknown>)[id];
        if (rec) await db!.table(t).put(rec); else await db!.table(t).delete(id);
      }
    });
    items.forEach(k => dirty.delete(k));
    for (const k of items) if (!dirty.has(k)) delete journal[k];
    saveJournal();
    setSaveError(false);
  } catch (err) {
    console.error('Kayıt başarısız', err);
    setSaveError(true);
  }
}

/** Tüm bekleyen yazmalar bitince çözülür */
export function flush(): Promise<void> { return chain; }

export function put<T extends TableName>(table: T, rec: Row<T>) {
  (state[table] as Record<string, unknown>)[(rec as { id: string }).id] = rec;
  schedule(table, (rec as { id: string }).id);
  notify();
}
export function del(table: TableName, id: string) {
  delete (state[table] as Record<string, unknown>)[id];
  schedule(table, id);
  notify();
}
/** Nesneyi yerinde değiştirdikten sonra kaydet */
export function touch(table: TableName, id: string) {
  schedule(table, id);
  notify();
}

/** İçe aktarma / sıfırlama: tüm tabloları tek işlemde değiştir */
export async function replaceAll(data: DataV4) {
  state = fromData(data);
  dirty.clear();
  journal = {};
  saveJournal();
  notify();
  if (!db) return;
  await chain;
  await db.transaction('rw', TABLES.map(t => db!.table(t)), () => writeAll(db!, data, true));
}

export function getDb() { return db; }

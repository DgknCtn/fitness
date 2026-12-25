// Veriyi değiştiren işlemler. Geri alınabilir olanlar, yalnızca kendi işlemini geri alan bir fonksiyon döndürür.
import { morningFrom } from '../domain/schedule';
import { getState, put, del, touch, settings, replaceAll, toData } from './store';
import {
  sessionFor, sessionIdFor, typeKeyFor, defaultTypeKey, dayItems, itemSets, prevFor, isFrozen,
  checkId, findExerciseByName, typesOf,
} from './queries';
import type {
  Session, SetLog, TemplateItem, TypeKey, ScheduleItem, Meal, Measurement, Exercise, DayKind, DataV4, CardioLog, SetKind, Slot,
} from '../domain/types';
import { numIn, SET_LIMITS, uid, normName } from '../domain/parse';
import { todayStr } from '../domain/dates';
import { makeExercise } from '../domain/convert';
import { startTimer, stopTimerFor } from '../ui/timer';

export type Undo = () => void;

const clone = <T>(x: T): T => JSON.parse(JSON.stringify(x));

// ── Oturum ──
export function ensureSession(date: string): Session {
  const s = getState();
  let ses = sessionFor(s, date);
  if (!ses) {
    ses = {
      id: sessionIdFor(date), date, templateId: typeKeyFor(s, date),
      gymId: settings().currentGymId, plan: clone(dayItems(s, date, todayStr())),
    };
    put('sessions', ses);
  }
  return ses;
}
/** Donmamış oturumun planını güncel programla eşitle (geçmişte o günün programı olarak kalır) */
function syncPlan(ses: Session) {
  const s = getState();
  if (isFrozen(ses, todayStr()) || ses.custom) return;
  ses.plan = clone(dayItems(s, ses.date, todayStr()));
  touch('sessions', ses.id);
}

function findSet(ses: Session, item: TemplateItem, j: number): SetLog | undefined {
  return itemSets(getState(), ses.id, item.id).find(x => x.order === j);
}
function newSet(ses: Session, item: TemplateItem, j: number): SetLog {
  const st: SetLog = {
    id: uid('st_'), sessionId: ses.id, exerciseId: item.exerciseId, planItemId: item.id,
    order: j, kg: null, reps: null, kind: 'work', done: false,
  };
  put('sets', st);
  return st;
}
/** Hareketin bütün setleri boşsa kayıtları temizle (eski finalizeEntry) */
function cleanup(ses: Session, item: TemplateItem) {
  const sets = itemSets(getState(), ses.id, item.id);
  if (sets.every(x => !x.done && x.kg == null && x.reps == null && x.kind === 'work' && x.rir == null))
    sets.forEach(x => del('sets', x.id));
}

/** kg/tekrar girişi. Geçersizse false döner ve kaydetmez (H9). */
export function setField(date: string, item: TemplateItem, j: number, field: 'kg' | 'reps', raw: string): boolean {
  const [min, max] = SET_LIMITS[field];
  const n = numIn(raw, min, max, field === 'reps');
  if (n === null) return false;
  const ses = ensureSession(date);
  const st = findSet(ses, item, j) || newSet(ses, item, j);
  st[field] = n === '' ? null : n;
  touch('sets', st.id);
  cleanup(ses, item);
  syncPlan(ses);
  return true;
}

export function setValue(date: string, item: TemplateItem, j: number, field: 'kg' | 'reps', n: number) {
  const ses = ensureSession(date);
  const st = findSet(ses, item, j) || newSet(ses, item, j);
  st[field] = field === 'reps' ? Math.max(0, Math.round(n)) : Math.max(0, Math.round(n * 100) / 100);
  touch('sets', st.id);
  syncPlan(ses);
}

export function setMeta(date: string, item: TemplateItem, j: number, patch: { rir?: number | null; kind?: SetKind }) {
  const ses = ensureSession(date);
  const st = findSet(ses, item, j) || newSet(ses, item, j);
  if ('rir' in patch) { if (patch.rir == null) delete st.rir; else st.rir = patch.rir; }
  if (patch.kind) st.kind = patch.kind;
  touch('sets', st.id);
  cleanup(ses, item);
  syncPlan(ses);
}

export interface ToggleResult { done: boolean; setId: string }

/** ✓: boş alanları geçen seferin değerleriyle doldurur → tek dokunuşla "aynısı" */
export function toggleSet(date: string, item: TemplateItem, j: number, fill?: { kg?: number | null; reps?: number | null }, restSec?: number | null): ToggleResult {
  const ses = ensureSession(date);
  const st = findSet(ses, item, j) || newSet(ses, item, j);
  if (!st.done) {
    if (fill) {
      if (st.kg == null && fill.kg != null) st.kg = fill.kg;
      if (st.reps == null && fill.reps != null) st.reps = fill.reps;
    } else {
      const prev = prevFor(getState(), item.exerciseId, date, ses.gymId);
      const work = prev?.sets.filter(x => x.kind !== 'warmup') || [];
      const p = work.find(x => x.order === j) || work[work.length - 1];
      if (p) {
        if (st.kg == null && p.kg != null) st.kg = p.kg;
        if (st.reps == null && p.reps != null) st.reps = p.reps;
      }
    }
    st.done = true;
    st.doneAt = Date.now();
    if (!ses.startedAt) { ses.startedAt = Date.now(); touch('sessions', ses.id); }
    if (restSec !== null) startTimer(restSec ?? restSecFor(item), st.id);
    navigator.vibrate?.(15);
  } else {
    st.done = false;
    delete st.doneAt;
    stopTimerFor(st.id);
  }
  touch('sets', st.id);
  cleanup(ses, item);
  syncPlan(ses);
  return { done: st.done, setId: st.id };
}

export function restSecFor(item: TemplateItem): number {
  const ex = getState().exercises[item.exerciseId];
  return item.restSec || ex?.restSec || settings().restSec || 90;
}

export function addSet(date: string, item: TemplateItem, kind: SetKind = 'work') {
  const ses = ensureSession(date);
  const sets = itemSets(getState(), ses.id, item.id);
  const n = Math.max(item.sets, ...sets.map(x => x.order + 1));
  const st = newSet(ses, item, n);
  st.kind = kind;
  syncPlan(ses);
}

export function removeSet(date: string, item: TemplateItem, j: number): Undo | null {
  const ses = sessionFor(getState(), date);
  if (!ses) return null;
  const sets = itemSets(getState(), ses.id, item.id);
  const st = sets.find(x => x.order === j);
  const later = sets.filter(x => x.order > j);
  if (st) del('sets', st.id);
  later.forEach(x => { x.order--; touch('sets', x.id); });
  cleanup(ses, item);
  if (!st) return null;
  const saved = clone(st);
  return () => {
    itemSets(getState(), ses.id, item.id).filter(x => x.order >= j).forEach(x => { x.order++; touch('sets', x.id); });
    put('sets', saved);
  };
}

// ── Antrenman başlat / bitir, salon, not ──
export function startSession(date: string) {
  const ses = ensureSession(date);
  ses.startedAt = ses.startedAt || Date.now();
  delete ses.finishedAt;
  touch('sessions', ses.id);
}
export function finishSession(date: string) {
  const ses = ensureSession(date);
  syncPlan(ses);
  ses.startedAt = ses.startedAt || Date.now();
  ses.finishedAt = Date.now();
  touch('sessions', ses.id);
}
export function reopenSession(date: string) {
  const ses = sessionFor(getState(), date);
  if (!ses) return;
  delete ses.finishedAt;
  touch('sessions', ses.id);
}
export function setSessionGym(date: string, gymId: string) {
  const ses = ensureSession(date);
  ses.gymId = gymId;
  touch('sessions', ses.id);
  const st = settings();
  st.currentGymId = gymId;
  touch('settings', 'app');
}
export function setSessionNote(date: string, note: string) {
  const ses = ensureSession(date);
  if (note) ses.note = note; else delete ses.note;
  touch('sessions', ses.id);
}
/** Yalnızca o antrenman için hareketi değiştir (makine doluysa) */
export function swapExercise(date: string, item: TemplateItem, newName: string) {
  const ses = ensureSession(date);
  const exId = exerciseForName(newName);
  syncPlan(ses);
  const planItem = ses.plan.find(p => p.id === item.id);
  if (!planItem) return;
  const swapped: TemplateItem = { ...planItem, id: uid('sw_'), exerciseId: exId, note: `${getState().exercises[item.exerciseId]?.name || ''} yerine` };
  ses.plan.splice(ses.plan.indexOf(planItem), 1, swapped);
  ses.custom = true; // o güne özel: canlı program yerine oturum planı
  touch('sessions', ses.id);
}
/** O antrenmanda sırayı değiştir */
export function moveInSession(date: string, item: TemplateItem, dir: -1 | 1) {
  const ses = ensureSession(date);
  syncPlan(ses);
  const i = ses.plan.findIndex(p => p.id === item.id), k = i + dir;
  if (i < 0 || k < 0 || k >= ses.plan.length) return;
  [ses.plan[i], ses.plan[k]] = [ses.plan[k], ses.plan[i]];
  ses.custom = true;
  touch('sessions', ses.id);
}
export function resetSessionPlan(date: string) {
  const ses = sessionFor(getState(), date);
  if (!ses) return;
  delete ses.custom;
  touch('sessions', ses.id);
  syncPlan(ses);
}

// ── Gün tipi ──
export function setDayType(date: string, tk: TypeKey) {
  const s = getState(), st = settings();
  if (tk === defaultTypeKey(s, date)) delete st.dateWorkoutType[date];
  else st.dateWorkoutType[date] = tk;
  touch('settings', 'app');
  const ses = sessionFor(s, date);
  if (ses && !isFrozen(ses, todayStr())) {
    ses.templateId = tk;
    touch('sessions', ses.id);
    syncPlan(ses);
  }
}
export function setDefaultType(dow: number, tk: TypeKey) {
  settings().days[dow] = tk;
  touch('settings', 'app');
}

// ── Tikler ──
export function toggleCheck(date: string, key: string) {
  const id = checkId(date, key);
  if (getState().checks[id]) del('checks', id); else put('checks', { id, date, key });
}
export function resetChecks(date: string): Undo {
  const removed = Object.values(getState().checks).filter(c => c.date === date);
  removed.forEach(c => del('checks', c.id));
  return () => removed.forEach(c => put('checks', c));
}

// ── Egzersiz kütüphanesi ve program ──
export function exerciseForName(name: string): string {
  const s = getState();
  const found = findExerciseByName(s, name, normName);
  if (found) {
    if (found.archived) { found.archived = false; touch('exercises', found.id); }
    return found.id;
  }
  let ex = makeExercise(name);
  if (s.exercises[ex.id]) ex = { ...ex, id: ex.id + '_' + uid() };
  put('exercises', ex);
  return ex.id;
}

function refreshArchived(exId: string) {
  const ex = getState().exercises[exId];
  if (!ex) return;
  const archived = typesOf(getState(), exId).length === 0;
  if (ex.archived !== archived) { ex.archived = archived; touch('exercises', exId); }
}

export interface ItemForm {
  name: string; sets: number; repMin: number; repMax: number; targetRir?: string; note?: string;
  restSec?: number; increment?: number; equipment?: Exercise['equipment']; muscle?: string;
  renameAll: boolean;
  /** undefined: değiştirme */
  supersetWithNext?: boolean;
}

export function saveTemplateItem(tk: TypeKey, idx: number, f: ItemForm) {
  const s = getState();
  const tpl = s.templates[tk];
  const old = idx >= 0 ? tpl.items[idx] : null;
  let exerciseId: string;
  if (!old) exerciseId = exerciseForName(f.name);
  else {
    const cur = s.exercises[old.exerciseId];
    exerciseId = old.exerciseId;
    if (!cur || normName(cur.name) !== normName(f.name)) {
      const other = findExerciseByName(s, f.name, normName);
      const usedElsewhere = typesOf(s, old.exerciseId).some(t => t !== tk) ||
        tpl.items.some((i, k) => k !== idx && i.exerciseId === old.exerciseId);
      if (f.renameAll || !usedElsewhere) {
        if (other && other.id !== old.exerciseId) {
          // Yeni ad başka bir hareketle aynı: birleştir
          for (const t of Object.values(s.templates)) {
            let ch = false;
            t.items.forEach(i => { if (i.exerciseId === old.exerciseId) { i.exerciseId = other.id; ch = true; } });
            if (ch) touch('templates', t.id);
          }
          Object.values(s.sets).forEach(x => { if (x.exerciseId === old.exerciseId) { x.exerciseId = other.id; touch('sets', x.id); } });
          if (other.archived) { other.archived = false; touch('exercises', other.id); }
          exerciseId = other.id;
          refreshArchived(old.exerciseId);
        } else if (cur) {
          cur.name = f.name.trim();
          touch('exercises', cur.id);
        }
      } else {
        // Yalnızca bu günde: bu satır yeni (ya da aynı adlı) harekete bağlanır, eski geçmiş eski adda kalır
        exerciseId = other ? other.id : exerciseForName(f.name);
      }
    }
  }
  const ex = getState().exercises[exerciseId];
  if (ex) {
    let ch = false;
    if (f.increment != null && ex.increment !== f.increment) { ex.increment = f.increment; ch = true; }
    if (f.equipment && ex.equipment !== f.equipment) { ex.equipment = f.equipment; ch = true; }
    if (f.muscle && ex.muscle !== f.muscle) { ex.muscle = f.muscle; ch = true; }
    if (ch) touch('exercises', ex.id);
  }
  const item: TemplateItem = {
    id: old?.id || uid('it_'), exerciseId, sets: Math.max(1, f.sets || 1),
    repMin: f.repMin, repMax: f.repMax,
  };
  if (f.targetRir) item.targetRir = f.targetRir;
  if (f.note) item.note = f.note;
  if (f.restSec) item.restSec = f.restSec;
  if (old?.supersetGroup) item.supersetGroup = old.supersetGroup;
  if (old) tpl.items[idx] = item; else tpl.items.push(item);
  if (f.supersetWithNext !== undefined) setSuperset(tpl.items, tpl.items.indexOf(item), f.supersetWithNext);
  touch('templates', tk);
  if (old && old.exerciseId !== exerciseId) refreshArchived(old.exerciseId);
}

/** i. hareketi sonrakiyle süperset yap / ayır. Tek kalan grup üyesinin grubu kalkar. */
function setSuperset(items: TemplateItem[], i: number, on: boolean) {
  const it = items[i], next = items[i + 1];
  if (on && next) {
    const g = it.supersetGroup || next.supersetGroup || it.id;
    it.supersetGroup = g; next.supersetGroup = g;
  } else if (!on && it.supersetGroup && next?.supersetGroup === it.supersetGroup) {
    // grubu buradan böl: sonraki ve sonrası yeni gruba
    const g = it.supersetGroup, ng = next.id;
    for (let k = i + 1; k < items.length && items[k].supersetGroup === g; k++) items[k].supersetGroup = ng;
  }
  // tek üyeli grupları temizle
  const count = new Map<string, number>();
  items.forEach(x => { if (x.supersetGroup) count.set(x.supersetGroup, (count.get(x.supersetGroup) || 0) + 1); });
  items.forEach(x => { if (x.supersetGroup && count.get(x.supersetGroup)! < 2) delete x.supersetGroup; });
}

export function deleteTemplateItem(tk: TypeKey, idx: number): Undo {
  const tpl = getState().templates[tk];
  const [item] = tpl.items.splice(idx, 1);
  touch('templates', tk);
  refreshArchived(item.exerciseId); // geçmiş kaybolmaz: hareket arşive geçer (H5)
  return () => {
    const t = getState().templates[tk];
    if (!t.items.some(i => i.id === item.id)) t.items.splice(Math.min(idx, t.items.length), 0, item);
    touch('templates', tk);
    refreshArchived(item.exerciseId);
  };
}
export function moveTemplateItem(tk: TypeKey, i: number, dir: -1 | 1) {
  const items = getState().templates[tk].items, j = i + dir;
  if (j < 0 || j >= items.length) return;
  [items[i], items[j]] = [items[j], items[i]];
  touch('templates', tk);
}

// ── Zamanlama ve öğünler ──
export function saveScheduleItem(it: ScheduleItem) { put('schedule', it); }
export function deleteScheduleItem(id: string): Undo {
  const it = getState().schedule[id];
  del('schedule', id);
  return () => put('schedule', it);
}
export function saveMeal(m: Meal) { put('meals', m); }
export function deleteMeal(id: string): Undo {
  const m = getState().meals[id];
  del('meals', id);
  return () => put('meals', m);
}
export function saveMacros(kind: DayKind, m: { kcal: string; protein: string; carb: string; fat: string }) {
  settings().macros[kind] = m;
  touch('settings', 'app');
}

// ── Ölçümler ──
export function saveMeasurement(m: Measurement) { put('measurements', m); }
export function deleteMeasurement(id: string): Undo {
  const m = getState().measurements[id];
  del('measurements', id);
  return () => put('measurements', m);
}
export function saveQuickWeight(kilo: number) {
  const today = todayStr();
  const ex = Object.values(getState().measurements).find(m => m.date === today);
  if (ex) { ex.kilo = kilo; touch('measurements', ex.id); }
  else put('measurements', { id: uid('m_'), date: today, kilo });
}

// ── Cardio ──
export function saveCardio(c: CardioLog) { put('cardio', c); }
export function deleteCardio(id: string): Undo {
  const c = getState().cardio[id];
  del('cardio', id);
  return () => put('cardio', c);
}

// ── Ayarlar ──
export function changeRestSec(delta: number) {
  const st = settings();
  st.restSec = Math.min(600, Math.max(15, (st.restSec || 90) + delta));
  touch('settings', 'app');
}
export function updateSettings(patch: Partial<ReturnType<typeof settings>>) {
  Object.assign(settings(), patch);
  touch('settings', 'app');
}

/** Tümünü değiştir (içe aktarma, sıfırlama); önceki veriyi döndürür */
export async function replaceData(data: DataV4): Promise<DataV4> {
  const before = clone(toData());
  await replaceAll(data);
  return before;
}

// ── Faz 3 ──
/** Öneriyi boş ve tamamlanmamış setlere yaz */
export function applySuggestion(date: string, item: TemplateItem, kg: number, reps: number[]) {
  const ses = ensureSession(date);
  for (let j = 0; j < Math.max(item.sets, reps.length); j++) {
    const st = findSet(ses, item, j) || newSet(ses, item, j);
    if (st.done || st.kind === 'warmup') continue;
    if (st.kg == null) st.kg = kg;
    if (st.reps == null) st.reps = reps[j] ?? reps[reps.length - 1];
    touch('sets', st.id);
  }
  syncPlan(ses);
}

export function setExerciseNote(exerciseId: string, note: string) {
  const ex = getState().exercises[exerciseId];
  if (!ex) return;
  if (note) ex.note = note; else delete ex.note;
  touch('exercises', ex.id);
}

/** Programdaki ve (varsa) o günün planındaki hareket satırını güncelle */
export function updateItem(date: string, itemId: string, patch: Partial<TemplateItem>) {
  const s = getState();
  for (const t of Object.values(s.templates)) {
    const it = t.items.find(i => i.id === itemId);
    if (it) { Object.assign(it, patch); touch('templates', t.id); }
  }
  const ses = sessionFor(s, date);
  const pi = ses?.plan.find(i => i.id === itemId);
  if (ses && pi) { Object.assign(pi, patch); touch('sessions', ses.id); }
}

// ── Sabah / akşam antrenmanı ──
export function setDateSlot(date: string, slot: Slot | null) {
  const st = settings();
  const map = { ...(st.dateSlot || {}) };
  if (slot) map[date] = slot; else delete map[date];
  st.dateSlot = map;
  touch('settings', 'app');
}
export function setSlotDay(dow: number, slot: Slot) {
  const st = settings();
  st.slotDays = { ...(st.slotDays || {}), [dow]: slot };
  touch('settings', 'app');
}
/** Akşam şablonundan sabah şablonu oluştur (yoksa) */
export function createMorningTemplate(at = '07:00'): number {
  const s = getState();
  if (Object.values(s.schedule).some(i => i.dayKind === 'train_am')) return 0;
  const items = morningFrom(Object.values(s.schedule).filter(i => i.dayKind === 'train'), at, () => uid('am_'));
  items.forEach(i => put('schedule', i));
  return items.length;
}

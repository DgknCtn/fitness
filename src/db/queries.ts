// Durumdan türetilen okumalar. Yan etkisiz.
import { type State, getVersion } from './store';
import type { Exercise, SetLog, Session, TemplateItem, TypeKey, ScheduleItem, Meal, Pill } from '../domain/types';
import { WORKOUT_TYPE_META, TYPE_KEYS } from '../domain/types';
import { dowOf, timeToMins } from '../domain/dates';
import { suggest, type PSession, type Suggestion } from '../domain/progression';
import { sessionPRs, volume, type PR } from '../domain/stats';

// ── Setler için önbellekli dizin (her değişiklikte yeniden kurulur) ──
let idx: { v: number; s: State; bySession: Map<string, SetLog[]>; byExercise: Map<string, SetLog[]> } | null = null;
function index(s: State) {
  const v = getVersion();
  if (idx && idx.v === v && idx.s === s) return idx;
  const bySession = new Map<string, SetLog[]>(), byExercise = new Map<string, SetLog[]>();
  for (const st of Object.values(s.sets)) {
    if (!bySession.has(st.sessionId)) bySession.set(st.sessionId, []);
    bySession.get(st.sessionId)!.push(st);
    if (!byExercise.has(st.exerciseId)) byExercise.set(st.exerciseId, []);
    byExercise.get(st.exerciseId)!.push(st);
  }
  bySession.forEach(a => a.sort((x, y) => x.order - y.order));
  idx = { v, s, bySession, byExercise };
  return idx;
}

export const sessionIdFor = (date: string) => 's_' + date;
export function sessionFor(s: State, date: string): Session | undefined { return s.sessions[sessionIdFor(date)]; }

export function defaultTypeKey(s: State, date: string): TypeKey {
  return s.settings.app.days[dowOf(date)] || 'rest';
}
export function typeKeyFor(s: State, date: string): TypeKey {
  const ses = sessionFor(s, date);
  if (ses && sessionSets(s, ses.id).length) return ses.templateId;
  return s.settings.app.dateWorkoutType[date] || defaultTypeKey(s, date);
}
export function metaFor(s: State, date: string) {
  return WORKOUT_TYPE_META[typeKeyFor(s, date)] || WORKOUT_TYPE_META.rest;
}

export function sessionSets(s: State, sessionId: string): SetLog[] {
  return index(s).bySession.get(sessionId) || [];
}
export function itemSets(s: State, sessionId: string, planItemId: string): SetLog[] {
  return sessionSets(s, sessionId).filter(x => x.planItemId === planItemId);
}
export function exerciseSets(s: State, exerciseId: string): SetLog[] {
  return index(s).byExercise.get(exerciseId) || [];
}

/** Geçmiş ya da bitmiş oturumun planı donmuştur: program değişse de görünümü değişmez */
export function isFrozen(ses: Session | undefined, today: string): boolean {
  return !!ses && (!!ses.finishedAt || ses.date < today);
}

/** Günün hareket listesi */
export function dayItems(s: State, date: string, today: string): TemplateItem[] {
  const ses = sessionFor(s, date);
  if (ses && (isFrozen(ses, today) || ses.custom) && ses.plan.length) return ses.plan;
  const tk = typeKeyFor(s, date);
  const meta = WORKOUT_TYPE_META[tk];
  if (!meta.isTraining) return [];
  const live = s.templates[tk]?.items || [];
  if (!ses) return live;
  const extra = ses.plan.filter(p => !live.some(l => l.id === p.id) && itemSets(s, ses.id, p.id).length);
  return [...live, ...extra];
}

/** Gösterilecek set satırları: programdaki set sayısı ya da kayıtlı en yüksek sıra */
export function setRows(s: State, date: string, item: TemplateItem): (SetLog | undefined)[] {
  const ses = sessionFor(s, date);
  const sets = ses ? itemSets(s, ses.id, item.id) : [];
  const n = Math.max(item.sets, ...sets.map(x => x.order + 1));
  return Array.from({ length: n }, (_, j) => sets.find(x => x.order === j));
}

export function itemFinished(s: State, date: string, item: TemplateItem): boolean {
  return setRows(s, date, item).every(x => x && x.done);
}

export const isFilled = (x: SetLog) => x.done || x.kg != null || x.reps != null;

export interface PrevResult { date: string; sets: SetLog[]; gymId?: string; otherGym: boolean }

/** Aynı hareketin bu tarihten önceki son kaydı. gymId verilirse önce aynı salon, yoksa diğerinden. */
export function prevFor(s: State, exerciseId: string, date: string, gymId?: string): PrevResult | null {
  const bySes = new Map<string, SetLog[]>();
  for (const x of exerciseSets(s, exerciseId)) {
    const ses = s.sessions[x.sessionId];
    if (!ses || ses.date >= date || !isFilled(x)) continue;
    if (!bySes.has(ses.id)) bySes.set(ses.id, []);
    bySes.get(ses.id)!.push(x);
  }
  const list = [...bySes.keys()].map(id => s.sessions[id]).sort((a, b) => b.date.localeCompare(a.date));
  const pick = (gymId && list.find(x => x.gymId === gymId)) || list[0];
  if (!pick) return null;
  const sets = bySes.get(pick.id)!.sort((a, b) => a.order - b.order);
  return { date: pick.date, sets, gymId: pick.gymId, otherGym: !!gymId && !!pick.gymId && pick.gymId !== gymId };
}

// ── Günlük ve beslenme ──
export function dayKind(s: State, date: string) {
  return metaFor(s, date).isTraining ? 'train' : 'rest';
}
/** Antrenman günü sabah mı akşam mı: güne özel seçim > haftanın günü > akşam */
export function slotFor(s: State, date: string): 'am' | 'pm' {
  const st = s.settings.app;
  return st.dateSlot?.[date] || st.slotDays?.[dowOf(date)] || 'pm';
}
export const hasMorningTemplate = (s: State) => Object.values(s.schedule).some(i => i.dayKind === 'train_am');
export function scheduleKindFor(s: State, date: string): 'train' | 'train_am' | 'rest' {
  const kind = dayKind(s, date);
  return kind === 'train' && slotFor(s, date) === 'am' && hasMorningTemplate(s) ? 'train_am' : kind;
}
export function scheduleFor(s: State, date: string): ScheduleItem[] {
  const kind = scheduleKindFor(s, date);
  const name = metaFor(s, date).name;
  return Object.values(s.schedule).filter(i => i.dayKind === kind)
    .sort((a, b) => timeToMins(a.time) - timeToMins(b.time))
    .map(i => ({ ...i, pills: i.pills.map(p => ({ ...p, t: p.t === '{GÜN}' ? name : p.t })) }));
}
export function mealsFor(s: State, date: string): Meal[] {
  const kind = dayKind(s, date);
  return Object.values(s.meals).filter(m => m.dayKind === kind).sort((a, b) => timeToMins(a.time) - timeToMins(b.time));
}
export const pillKey = (item: ScheduleItem, p: Pill) => `${item.id}_${p.id}`;
export const checkId = (date: string, key: string) => `${date}|${key}`;
export function isChecked(s: State, date: string, key: string) { return !!s.checks[checkId(date, key)]; }

export function dayStats(s: State, date: string, today: string) {
  let wDone = 0, wTotal = 0;
  for (const it of dayItems(s, date, today)) {
    const rows = setRows(s, date, it);
    wTotal += rows.length;
    wDone += rows.filter(x => x && x.done).length;
  }
  let cDone = 0, cTotal = 0;
  for (const it of scheduleFor(s, date)) for (const p of it.pills) { cTotal++; if (isChecked(s, date, pillKey(it, p))) cDone++; }
  const meals = mealsFor(s, date);
  const fDone = meals.filter(m => isChecked(s, date, `meal_${m.id}`)).length;
  return { wDone, wTotal, cDone, cTotal, fDone, fTotal: meals.length };
}

// ── Egzersiz kütüphanesi ──
/** Programda kullanılan ilk antrenman tipi; hiçbirinde yoksa null (arşiv) */
export function firstTypeOf(s: State, exerciseId: string): TypeKey | null {
  for (const tk of TYPE_KEYS) if (s.templates[tk]?.items.some(i => i.exerciseId === exerciseId)) return tk;
  return null;
}
export function typesOf(s: State, exerciseId: string): TypeKey[] {
  return TYPE_KEYS.filter(tk => s.templates[tk]?.items.some(i => i.exerciseId === exerciseId));
}
export function findExerciseByName(s: State, name: string, norm: (x: string) => string): Exercise | undefined {
  const k = norm(name);
  return Object.values(s.exercises).find(e => norm(e.name) === k);
}
export function itemExercise(s: State, item: TemplateItem): Exercise {
  return s.exercises[item.exerciseId] || { id: item.exerciseId, name: '?', muscle: 'other', equipment: 'machine', increment: 2.5, archived: true };
}

// ── Faz 3: öneri ve oturum özeti ──

/** Hareketin bu tarihten önceki oturumları (en yeni önce) */
export function exerciseHistory(s: State, exerciseId: string, before: string): (PSession & { id: string })[] {
  const by = new Map<string, PSession & { id: string }>();
  for (const x of exerciseSets(s, exerciseId)) {
    const ses = s.sessions[x.sessionId];
    if (!ses || ses.date >= before) continue;
    if (!by.has(ses.id)) by.set(ses.id, { id: ses.id, date: ses.date, gymId: ses.gymId, sets: [] });
    by.get(ses.id)!.sets.push(x);
  }
  return [...by.values()].sort((a, b) => b.date.localeCompare(a.date));
}

export interface ItemSuggestion extends Suggestion { otherGym: boolean; gymName?: string }

/** Öneri önce aynı salondan; aynı salonda kayıt yoksa diğerinden (etiketiyle) */
export function suggestionFor(s: State, item: TemplateItem, date: string, gymId?: string): ItemSuggestion | null {
  const hist = exerciseHistory(s, item.exerciseId, date);
  const ex = s.exercises[item.exerciseId];
  const same = gymId ? hist.filter(h => h.gymId === gymId) : [];
  const useSame = same.some(h => h.sets.some(x => x.done && x.kind === 'work'));
  const list = useSame ? same : hist;
  const sug = suggest(list, { sets: item.sets, repMin: item.repMin, repMax: item.repMax }, ex?.increment ?? 2.5);
  if (!sug) return null;
  const src = list.find(h => h.date === sug.fromDate);
  const otherGym = !!gymId && !useSame && !!src?.gymId && src.gymId !== gymId;
  return { ...sug, otherGym, gymName: otherGym ? s.settings.app.gyms.find(g => g.id === src!.gymId)?.name : undefined };
}

export interface SessionSummary {
  durationMs: number | null; sets: number; volume: number;
  prs: { exerciseId: string; name: string; prs: PR[] }[];
}
export function sessionSummary(s: State, date: string): SessionSummary | null {
  const ses = sessionFor(s, date);
  if (!ses) return null;
  const sets = sessionSets(s, ses.id);
  const work = sets.filter(x => x.done && x.kind !== 'warmup');
  const exIds = [...new Set(work.map(x => x.exerciseId))];
  const prs = exIds.map(id => {
    const prev = exerciseHistory(s, id, date).flatMap(h => h.sets);
    return { exerciseId: id, name: s.exercises[id]?.name || '?', prs: sessionPRs(work.filter(x => x.exerciseId === id), prev) };
  }).filter(p => p.prs.length);
  return {
    durationMs: ses.startedAt ? (ses.finishedAt || Date.now()) - ses.startedAt : null,
    sets: work.length, volume: volume(work), prs,
  };
}

/** Süperset grubunda bu hareketten sonra gelen var mı (sayaç ikinciden sonra başlar) */
export function supersetHasNext(items: TemplateItem[], item: TemplateItem): boolean {
  if (!item.supersetGroup) return false;
  const i = items.indexOf(item);
  return !!items[i + 1] && items[i + 1].supersetGroup === item.supersetGroup;
}

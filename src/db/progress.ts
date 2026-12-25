// Gelişim ekranı sorguları: veriyi domain/stats fonksiyonlarına bağlar.
import type { State } from './store';
import { exerciseSets, sessionSets, typeKeyFor } from './queries';
import { exerciseSeries, records, weeklySetsByMuscle, movingAvg7, weeklyChange, weekSummary, type SSession, type WPoint } from '../domain/stats';
import { addDays, mondayOf } from '../domain/dates';
import { toCsv } from '../domain/csv';
import { WORKOUT_TYPE_META } from '../domain/types';
import { MUSCLES } from '../domain/exercise-meta';

export function exerciseSessions(s: State, exId: string): SSession[] {
  const by = new Map<string, SSession>();
  for (const x of exerciseSets(s, exId)) {
    const ses = s.sessions[x.sessionId];
    if (!ses) continue;
    if (!by.has(ses.id)) by.set(ses.id, { id: ses.id, date: ses.date, sets: [] });
    by.get(ses.id)!.sets.push(x);
  }
  return [...by.values()].sort((a, b) => a.date.localeCompare(b.date));
}

export const seriesFor = (s: State, exId: string) => exerciseSeries(exerciseSessions(s, exId));
export const recordsFor = (s: State, exId: string) => records(exerciseSessions(s, exId));

export function allSessions(s: State): SSession[] {
  return Object.values(s.sessions).map(ses => ({ id: ses.id, date: ses.date, sets: sessionSets(s, ses.id) }));
}

export function weekly(s: State, today: string) {
  const sum = weekSummary(allSessions(s), today);
  const ws = sum.weekStart;
  const rows = Object.values(s.sets).flatMap(x => {
    const ses = s.sessions[x.sessionId];
    return ses ? [{ date: ses.date, muscle: s.exercises[x.exerciseId]?.muscle || 'other', s: x }] : [];
  });
  const muscles = weeklySetsByMuscle(rows, ws);
  const prevMuscles = weeklySetsByMuscle(rows, addDays(ws, -7));
  const cardioMin = Object.values(s.cardio).filter(c => c.date >= ws && c.date < addDays(ws, 7)).reduce((a, c) => a + c.minutes, 0);
  return { ...sum, muscles, prevMuscles, cardioMin };
}

export const muscleName = (k: string) => MUSCLES[k] || k;

export function bodySeries(s: State, key: 'kilo' | 'bel' = 'kilo'): WPoint[] {
  return Object.values(s.measurements).filter(m => m[key] != null)
    .map(m => ({ date: m.date, v: m[key] as number })).sort((a, b) => a.date.localeCompare(b.date));
}
export function weightTrend(s: State, today: string) {
  const pts = bodySeries(s, 'kilo');
  const avg = movingAvg7(pts);
  return { pts, avg, weeklyChange: weeklyChange(pts, today), lastAvg: avg.length ? avg[avg.length - 1].v : null };
}

/** Son 4 hafta ile önceki 4 haftanın en iyi tahmini 1RM'i: yüzde değişim */
export function strengthTrends(s: State, today: string) {
  const cut = addDays(today, -28), cut2 = addDays(today, -56);
  const out: { id: string; name: string; now: number; before: number; pct: number }[] = [];
  for (const ex of Object.values(s.exercises)) {
    const ser = seriesFor(s, ex.id).filter(p => p.e1rm != null);
    const now = ser.filter(p => p.date > cut && p.date <= today);
    const before = ser.filter(p => p.date > cut2 && p.date <= cut);
    if (!now.length || !before.length) continue;
    const a = Math.max(...now.map(p => p.e1rm!)), b = Math.max(...before.map(p => p.e1rm!));
    out.push({ id: ex.id, name: ex.name, now: a, before: b, pct: Math.round((a - b) / b * 1000) / 10 });
  }
  return out.sort((a, b) => b.pct - a.pct);
}

/** Takvim: gün → o gün yapılan antrenmanın tipi ve set sayısı */
export function calendarMonth(s: State, days: string[]) {
  const m = new Map<string, { tk: string; color: string; sets: number; cardio: number }>();
  const byDate = new Map(Object.values(s.sessions).map(x => [x.date, x]));
  for (const d of days) {
    const ses = byDate.get(d);
    const sets = ses ? sessionSets(s, ses.id).filter(x => x.done && x.kind !== 'warmup').length : 0;
    const cardio = Object.values(s.cardio).filter(c => c.date === d).length;
    if (!sets && !cardio) continue;
    const tk = typeKeyFor(s, d);
    m.set(d, { tk, color: WORKOUT_TYPE_META[tk].color, sets, cardio });
  }
  return m;
}

export function setsCsv(s: State): string {
  const gyms = new Map(s.settings.app.gyms.map(g => [g.id, g.name]));
  const rows = Object.values(s.sets).flatMap(x => {
    const ses = s.sessions[x.sessionId];
    if (!ses) return [];
    return [[ses.date, WORKOUT_TYPE_META[typeKeyFor(s, ses.date)].name, s.exercises[x.exerciseId]?.name || '', x.order + 1,
      x.kind === 'warmup' ? 'ısınma' : x.kind === 'drop' ? 'drop' : 'çalışma', x.kg, x.reps, x.rir ?? null, x.done,
      ses.gymId ? gyms.get(ses.gymId) || '' : '', ses.note || '']];
  }).sort((a, b) => String(a[0]).localeCompare(String(b[0])) || String(a[2]).localeCompare(String(b[2]), 'tr') || (a[3] as number) - (b[3] as number));
  return toCsv(['tarih', 'gün', 'hareket', 'set', 'tür', 'kg', 'tekrar', 'rir', 'tamam', 'salon', 'not'], rows);
}

export function measurementsCsv(s: State): string {
  const keys = ['kilo', 'gogus', 'bel', 'kalca', 'kol', 'bacak', 'omuz', 'yag'] as const;
  const rows = Object.values(s.measurements).sort((a, b) => a.date.localeCompare(b.date))
    .map(m => [m.date, ...keys.map(k => m[k] ?? null), m.notes || '']);
  return toCsv(['tarih', ...keys, 'not'], rows);
}

export const thisWeek = (today: string) => mondayOf(today);

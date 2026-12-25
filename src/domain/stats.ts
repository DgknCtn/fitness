// İstatistik hesapları: saf fonksiyonlar. Yalnızca tamamlanan çalışma setleri sayılır.
import { addDays, mondayOf, daysBetween } from './dates';

export interface SSet { kg: number | null; reps: number | null; done: boolean; kind: 'warmup' | 'work' | 'drop' }
export interface SSession { id: string; date: string; sets: SSet[] }

const isWork = (x: SSet): x is SSet & { kg: number; reps: number } =>
  x.done && x.kind !== 'warmup' && x.kg != null && x.reps != null;

/** Epley tahmini 1RM: kg × (1 + tekrar/30). 12 tekrarın üstünde güvenilmez → null. */
export function e1rm(kg: number, reps: number): number | null {
  if (reps < 1 || reps > 12) return null;
  if (reps === 1) return kg;
  return Math.round(kg * (1 + reps / 30) * 10) / 10;
}

export function volume(sets: SSet[]): number {
  return sets.filter(isWork).reduce((a, x) => a + x.kg * x.reps, 0);
}

export interface SessionPoint { date: string; topKg: number; e1rm: number | null; volume: number }

/** Bir hareketin oturum başına özeti (tarihe göre artan) */
export function exerciseSeries(sessions: SSession[]): SessionPoint[] {
  return sessions
    .map(s => {
      const w = s.sets.filter(isWork);
      if (!w.length) return null;
      const est = w.map(x => e1rm(x.kg, x.reps)).filter((v): v is number => v != null);
      return { date: s.date, topKg: Math.max(...w.map(x => x.kg)), e1rm: est.length ? Math.max(...est) : null, volume: volume(w) };
    })
    .filter((p): p is SessionPoint => !!p)
    .sort((a, b) => a.date.localeCompare(b.date));
}

export type PRKind = 'weight' | 'reps' | 'e1rm';
export interface PR { kind: PRKind; kg: number; reps: number; value: number; prev: number | null }

/**
 * Bu oturumdaki rekorlar (öncekilerle karşılaştırarak):
 * - ağırlık: daha önce kaldırılmamış en ağır kg
 * - tekrar: aynı kg'da daha önce yapılmamış tekrar sayısı
 * - tahmini 1RM: daha yüksek Epley değeri (≤12 tekrar)
 * İlk kez yapılan harekette rekor sayılmaz (karşılaştıracak bir şey yok).
 */
export function sessionPRs(current: SSet[], previous: SSet[]): PR[] {
  const cur = current.filter(isWork), prev = previous.filter(isWork);
  if (!cur.length || !prev.length) return [];
  const out: PR[] = [];
  const prevMax = Math.max(...prev.map(x => x.kg));
  const top = cur.reduce((a, x) => (x.kg > a.kg || (x.kg === a.kg && x.reps > a.reps) ? x : a));
  if (top.kg > prevMax) out.push({ kind: 'weight', kg: top.kg, reps: top.reps, value: top.kg, prev: prevMax });
  else {
    // aynı kg'da daha çok tekrar (yalnızca o kg daha önce yapılmışsa)
    let best: PR | null = null;
    for (const x of cur) {
      const atKg = prev.filter(p => p.kg === x.kg);
      if (!atKg.length) continue;
      const pr = Math.max(...atKg.map(p => p.reps));
      if (x.reps > pr && (!best || x.kg > best.kg)) best = { kind: 'reps', kg: x.kg, reps: x.reps, value: x.reps, prev: pr };
    }
    if (best) out.push(best);
  }
  const est = (arr: typeof cur) => Math.max(-1, ...arr.map(x => e1rm(x.kg, x.reps) ?? -1));
  const ce = est(cur), pe = est(prev);
  if (ce > 0 && pe > 0 && ce > pe) {
    const x = cur.find(s => e1rm(s.kg, s.reps) === ce)!;
    out.push({ kind: 'e1rm', kg: x.kg, reps: x.reps, value: ce, prev: pe });
  }
  return out;
}

/** Bütün geçmişteki kişisel rekorlar */
export interface Records { maxKg: { kg: number; reps: number; date: string } | null; bestE1rm: { value: number; kg: number; reps: number; date: string } | null; repsAtKg: { kg: number; reps: number; date: string }[] }
export function records(sessions: SSession[]): Records {
  let maxKg: Records['maxKg'] = null, bestE1rm: Records['bestE1rm'] = null;
  const atKg = new Map<number, { kg: number; reps: number; date: string }>();
  for (const s of [...sessions].sort((a, b) => a.date.localeCompare(b.date))) {
    for (const x of s.sets.filter(isWork)) {
      if (!maxKg || x.kg > maxKg.kg || (x.kg === maxKg.kg && x.reps > maxKg.reps)) maxKg = { kg: x.kg, reps: x.reps, date: s.date };
      const e = e1rm(x.kg, x.reps);
      if (e != null && (!bestE1rm || e > bestE1rm.value)) bestE1rm = { value: e, kg: x.kg, reps: x.reps, date: s.date };
      const r = atKg.get(x.kg);
      if (!r || x.reps > r.reps) atKg.set(x.kg, { kg: x.kg, reps: x.reps, date: s.date });
    }
  }
  return { maxKg, bestE1rm, repsAtKg: [...atKg.values()].sort((a, b) => b.kg - a.kg) };
}

/** Haftalık çalışma seti sayısı (kas grubu başına) */
export function weeklySetsByMuscle(sets: { date: string; muscle: string; s: SSet }[], weekStart: string): Record<string, number> {
  const end = addDays(weekStart, 7);
  const out: Record<string, number> = {};
  for (const { date, muscle, s } of sets) {
    if (date < weekStart || date >= end || !isWork(s)) continue;
    out[muscle] = (out[muscle] || 0) + 1;
  }
  return out;
}

export interface WPoint { date: string; v: number }

/** Takvim günlerine göre 7 günlük hareketli ortalama (o güne kadarki son 7 gündeki ölçümler) */
export function movingAvg7(points: WPoint[]): WPoint[] {
  const sorted = [...points].sort((a, b) => a.date.localeCompare(b.date));
  return sorted.map(p => {
    const win = sorted.filter(q => q.date <= p.date && daysBetween(q.date, p.date) < 7);
    return { date: p.date, v: Math.round(win.reduce((a, q) => a + q.v, 0) / win.length * 100) / 100 };
  });
}

/** Haftalık değişim: son 7 günlük ortalama − ondan önceki 7 günün ortalaması */
export function weeklyChange(points: WPoint[], today: string): number | null {
  const avg = (from: string, to: string) => {
    const w = points.filter(p => p.date > from && p.date <= to);
    return w.length ? w.reduce((a, p) => a + p.v, 0) / w.length : null;
  };
  const a = avg(addDays(today, -7), today), b = avg(addDays(today, -14), addDays(today, -7));
  return a == null || b == null ? null : Math.round((a - b) * 100) / 100;
}

export interface WeekSummary {
  weekStart: string; sessions: number; volume: number; prevVolume: number; volumeDelta: number | null;
}
export function weekSummary(all: SSession[], today: string): WeekSummary {
  const ws = mondayOf(today), pws = addDays(ws, -7);
  const inRange = (a: string, b: string) => all.filter(s => s.date >= a && s.date < b && s.sets.some(isWork));
  const cur = inRange(ws, addDays(ws, 7)), prev = inRange(pws, ws);
  const v = cur.reduce((a, s) => a + volume(s.sets), 0), pv = prev.reduce((a, s) => a + volume(s.sets), 0);
  return { weekStart: ws, sessions: cur.length, volume: v, prevVolume: pv, volumeDelta: pv ? Math.round((v - pv) / pv * 1000) / 10 : null };
}

// Çift ilerleme kuralı (docs/PLAN.md Faz 3).
//
// Aynı hareketin aynı salondaki son antrenmanına bak (yalnızca tamamlanan çalışma setleri).
// Bütün setler repMax'e ulaştıysa      → kg + increment, hedef repMin
// Herhangi bir set repMin'in altındaysa → kg aynı, hedef repMin
// Aksi halde                            → kg aynı, hedef önceki tekrar + 1 (repMax'i geçmez)
// Üst üste 3 antrenmanda gelişme yoksa  → "Takıldı" işareti; kg kendiliğinden düşürülmez.

export interface PSet { kg: number | null; reps: number | null; done: boolean; kind: 'warmup' | 'work' | 'drop' }
export interface PSession { date: string; gymId?: string; sets: PSet[] }
export interface Target { sets: number; repMin: number; repMax: number }

export interface Suggestion {
  kg: number;
  reps: number[];       // set başına hedef tekrar
  rule: 'up' | 'below' | 'reps';
  reason: string;       // tek satır: "Geçen sefer 2×6 tamam, +2,5 kg"
  stalled: boolean;
  fromDate: string;
}

export const workSets = (s: PSession) => s.sets.filter(x => x.done && x.kind === 'work' && x.kg != null && x.reps != null) as (PSet & { kg: number; reps: number })[];

export const trKg = (n: number) => String(Math.round(n * 100) / 100).replace('.', ',');

/** Bir antrenmanın "gücü": en ağır kg ve o kg'daki toplam tekrar */
function perf(s: PSession) {
  const w = workSets(s);
  if (!w.length) return null;
  const top = Math.max(...w.map(x => x.kg));
  return { top, reps: w.filter(x => x.kg === top).reduce((a, x) => a + x.reps, 0) };
}
function improved(cur: PSession, prev: PSession): boolean {
  const a = perf(cur), b = perf(prev);
  if (!a || !b) return true;
  return a.top > b.top || (a.top === b.top && a.reps > b.reps);
}

/** Son 3 antrenmanın hiçbiri bir öncekini geçemediyse takıldı (en az 4 antrenman gerekir) */
export function isStalled(sessionsNewestFirst: PSession[]): boolean {
  const list = sessionsNewestFirst.filter(s => workSets(s).length);
  if (list.length < 4) return false;
  for (let i = 0; i < 3; i++) if (improved(list[i], list[i + 1])) return false;
  return true;
}

export function suggest(sessionsNewestFirst: PSession[], t: Target, increment: number): Suggestion | null {
  const last = sessionsNewestFirst.find(s => workSets(s).length);
  if (!last) return null;
  const w = workSets(last);
  const kg = Math.max(...w.map(x => x.kg));
  const atKg = w.filter(x => x.kg === kg);
  const n = Math.max(1, t.sets);
  const stalled = isStalled(sessionsNewestFirst);
  const repsTxt = atKg.map(x => x.reps).join('·');

  if (atKg.length >= n && atKg.every(x => x.reps >= t.repMax)) {
    const inc = increment > 0 ? increment : 0;
    return {
      kg: kg + inc, reps: Array(n).fill(t.repMin), rule: 'up', stalled, fromDate: last.date,
      reason: inc > 0 ? `Geçen sefer ${atKg.length}×${t.repMax} tamam, +${trKg(inc)} kg` : `Geçen sefer ${atKg.length}×${t.repMax} tamam, tekrar artır`,
    };
  }
  if (atKg.some(x => x.reps < t.repMin)) {
    return {
      kg, reps: Array(n).fill(t.repMin), rule: 'below', stalled, fromDate: last.date,
      reason: `Geçen sefer ${repsTxt} tekrar, aynı kg ile ${t.repMin} hedefle`,
    };
  }
  const reps = Array.from({ length: n }, (_, j) => {
    const prev = (atKg[j] || atKg[atKg.length - 1]).reps;
    return Math.min(t.repMax, prev + 1);
  });
  return { kg, reps, rule: 'reps', stalled, fromDate: last.date, reason: `Geçen sefer ${repsTxt}, her sette +1 tekrar` };
}

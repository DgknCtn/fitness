// spor_v3 (normalize edilmiş) → v4 kayıtları. Saf ve deterministik: aynı girdi aynı kimlikleri üretir.
import type {
  DataV4, Exercise, Template, TemplateItem, Session, SetLog, ScheduleItem, Meal, Check,
  Measurement, Settings, TypeKey, MetricKey,
} from './types';
import { WORKOUT_TYPE_META, TYPE_KEYS, DEFAULT_GYMS, METRIC_KEYS } from './types';
import { num, parseReps, normName, slug } from './parse';
import { dowOf } from './dates';
import { guessEquipment, guessMuscle, defaultIncrement } from './exercise-meta';
import { type Legacy, legacyEntrySets, legacySetFilled } from './legacy';

export function exerciseIdFor(name: string): string { return 'ex_' + slug(name); }

export function makeExercise(name: string, archived = false): Exercise {
  const equipment = guessEquipment(name);
  return {
    id: exerciseIdFor(name), name: name.trim(), muscle: guessMuscle(name), equipment,
    increment: defaultIncrement(equipment), archived,
  };
}

function itemFromLegacy(ex: Legacy, exerciseId: string): TemplateItem {
  const r = parseReps(ex.reps);
  const it: TemplateItem = {
    id: String(ex.id), exerciseId,
    sets: Math.max(1, parseInt(ex.sets) || 1), repMin: r.min, repMax: r.max,
  };
  if (ex.warm) it.targetRir = String(ex.warm);
  if (ex.note) it.note = String(ex.note);
  return it;
}

export function convertLegacy(p: Legacy): DataV4 {
  const exercises = new Map<string, Exercise>();
  const oldIdToEx = new Map<string, string>();
  const oldItem = new Map<string, TemplateItem>();

  const ensureEx = (name: string, archived: boolean): string => {
    const id = exerciseIdFor(name);
    const cur = exercises.get(id);
    if (!cur) exercises.set(id, makeExercise(name, archived));
    else if (!archived) cur.archived = false;
    return id;
  };

  const templates: Template[] = TYPE_KEYS.map(tk => {
    const meta = WORKOUT_TYPE_META[tk];
    const items = (p.workoutTypes[tk] || []).map((ex: Legacy) => {
      const exId = ensureEx(ex.name, false);
      oldIdToEx.set(String(ex.id), exId);
      const it = itemFromLegacy(ex, exId);
      oldItem.set(String(ex.id), it);
      return it;
    });
    return { id: tk, name: meta.name, color: meta.color, isTraining: meta.isTraining, items };
  });

  // "Super Set → X" notu: X'i ayrı hareket olarak ekle ve ikisini aynı süperset grubuna al
  templates.forEach(tpl => splitSupersetNotes(tpl.items, name => ensureEx(name, false)));

  // Programda olmayan ama kaydı bulunan hareketler → arşiv
  Object.keys(p.workoutLogs).forEach(oldId => {
    if (oldIdToEx.has(oldId)) return;
    const arc = p.archivedExercises?.[oldId];
    const name = arc?.name || `Silinmiş hareket (${oldId})`;
    oldIdToEx.set(oldId, ensureEx(name, true));
  });

  // Oturumlar: kaydı olan her gün bir oturum
  const byDate = new Map<string, { oldId: string; entry: Legacy }[]>();
  Object.entries(p.workoutLogs).forEach(([oldId, arr]) => (arr as Legacy[]).forEach(entry => {
    if (!legacyEntrySets(entry).some(legacySetFilled)) return;
    if (!byDate.has(entry.date)) byDate.set(entry.date, []);
    byDate.get(entry.date)!.push({ oldId, entry });
  }));

  const sessions: Session[] = [];
  const sets: SetLog[] = [];
  const tplById = new Map(templates.map(t => [t.id, t]));
  [...byDate.keys()].sort().forEach(date => {
    const tk: TypeKey = p.dateWorkoutType[date] || p.days[dowOf(date)]?.typeKey || 'rest';
    const tpl = tplById.get(tk)!;
    const logged = byDate.get(date)!;
    const order = (oldId: string) => {
      const i = tpl.items.findIndex(x => x.id === oldId);
      return i === -1 ? 1000 : i;
    };
    logged.sort((a, b) => order(a.oldId) - order(b.oldId));
    const sessionId = 's_' + date;
    const plan: TemplateItem[] = logged.map(({ oldId, entry }) => {
      const known = oldItem.get(oldId);
      if (known) return { ...known };
      return {
        id: oldId, exerciseId: oldIdToEx.get(oldId)!,
        sets: Math.max(1, legacyEntrySets(entry).length), repMin: 8, repMax: 12,
      };
    });
    sessions.push({ id: sessionId, date, templateId: tk, plan });
    logged.forEach(({ oldId, entry }) => {
      legacyEntrySets(entry).forEach((s, j) => {
        if (!legacySetFilled(s)) return;
        const reps = num(s.reps);
        sets.push({
          id: `${sessionId}_${oldId}_${j}`, sessionId, exerciseId: oldIdToEx.get(oldId)!, planItemId: oldId,
          order: j, kg: num(s.kg), reps: reps == null ? null : Math.round(reps), kind: 'work', done: !!s.done,
        });
      });
    });
  });

  const schedule: ScheduleItem[] = [
    ...p.trainSchedule.map((it: Legacy) => ({ ...schedOf(it), dayKind: 'train' as const })),
    ...p.restSchedule.map((it: Legacy) => ({ ...schedOf(it), dayKind: 'rest' as const })),
  ];
  const meals: Meal[] = [
    ...p.trainMeals.map((m: Legacy) => ({ ...mealOf(m), dayKind: 'train' as const })),
    ...p.restMeals.map((m: Legacy) => ({ ...mealOf(m), dayKind: 'rest' as const })),
  ];
  const checks: Check[] = [];
  Object.entries(p.checks).forEach(([date, c]) => {
    if (c && typeof c === 'object') Object.keys(c as object).forEach(key => {
      if ((c as Legacy)[key]) checks.push({ id: `${date}|${key}`, date, key });
    });
  });
  const measurements: Measurement[] = p.measurements.map((m: Legacy, i: number) => {
    const out: Measurement = { id: String(m.id || `m_${m.date}_${i}`), date: m.date };
    METRIC_KEYS.forEach((k: MetricKey) => { const v = num(m[k]); if (v != null) out[k] = v; });
    if (m.notes) out.notes = String(m.notes);
    return out;
  });
  const days: Record<number, TypeKey> = {};
  for (let d = 0; d < 7; d++) days[d] = p.days[d].typeKey;
  const settings: Settings = {
    id: 'app', restSec: p.settings.restSec, days, dateWorkoutType: { ...p.dateWorkoutType },
    macros: {
      train: macrosOf(p.macros.train), rest: macrosOf(p.macros.rest),
    },
    gyms: DEFAULT_GYMS.map(g => ({ ...g })),
  };

  return {
    exercises: [...exercises.values()], templates, sessions, sets, cardio: [],
    schedule, meals, checks, measurements, settings: [settings],
  };
}

const SUPERSET_RE = /super\s*-?\s*set\s*(?:→|->|>|:|-)\s*(.+)$/i;

/** Süperset notlarını gerçek harekete çevirir. Deterministik kimlik: <id>_ss */
export function splitSupersetNotes(items: TemplateItem[], ensureEx: (name: string) => string) {
  for (let i = 0; i < items.length; i++) {
    const it = items[i];
    const m = it.note?.match(SUPERSET_RE);
    if (!m || it.supersetGroup) continue;
    const partner = m[1].trim();
    const partnerId = ensureEx(partner);
    it.supersetGroup = it.id;
    delete it.note;
    const next = items[i + 1];
    if (next && next.exerciseId === partnerId) { next.supersetGroup = it.id; continue; }
    items.splice(i + 1, 0, {
      id: `${it.id}_ss`, exerciseId: partnerId, sets: it.sets, repMin: it.repMin, repMax: it.repMax,
      ...(it.targetRir ? { targetRir: it.targetRir } : {}), supersetGroup: it.id,
    });
    i++;
  }
}

function schedOf(it: Legacy) {
  return {
    id: String(it.id), time: String(it.time || '12:00'), title: String(it.title || ''),
    pills: (it.pills || []).map((pl: Legacy) => ({ id: String(pl.id), t: String(pl.t ?? ''), c: String(pl.c || 'supp') })),
  };
}
function mealOf(m: Legacy) {
  return { id: String(m.id), time: String(m.time || '12:00'), title: String(m.title || ''), body: String(m.body || ''), macro: String(m.macro || '') };
}
function macrosOf(m: Legacy) {
  return { kcal: String(m.kcal ?? ''), protein: String(m.protein ?? ''), carb: String(m.carb ?? ''), fat: String(m.fat ?? '') };
}

export function countV4(d: DataV4): { sessions: number; sets: number; measurements: number } {
  const withSets = new Set(d.sets.map(s => s.sessionId));
  return { sessions: d.sessions.filter(s => withSets.has(s.id)).length, sets: d.sets.length, measurements: d.measurements.length };
}

export { normName };

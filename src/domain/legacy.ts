// Eski tek-kayıt biçimi (localStorage `spor_v3`): doğrulama, varsayılanlar ve normalizasyon.
// Faz 1'deki index.html mantığının aynısı; Faz 2 dönüşümü bunun çıktısını kullanır.
import { WORKOUT_TYPE_META, TYPE_KEYS } from './types';
import { uid } from './parse';

/* eslint-disable @typescript-eslint/no-explicit-any */
export type Legacy = Record<string, any>;

export const isObj = (v: unknown): v is Record<string, any> => !!v && typeof v === 'object' && !Array.isArray(v);

export function defaultLegacy(): Legacy {
  return {
    days: {
      0: { name: 'Dinlenme', isTraining: false, color: 'swim', typeKey: 'rest' },
      1: { name: 'Push', isTraining: true, color: 'push', typeKey: 'push' },
      2: { name: 'Pull', isTraining: true, color: 'pull', typeKey: 'pull' },
      3: { name: 'Legs + Push 2', isTraining: true, color: 'legs', typeKey: 'legs' },
      4: { name: 'Dinlenme', isTraining: false, color: 'swim', typeKey: 'rest' },
      5: { name: 'Dinlenme', isTraining: false, color: 'swim', typeKey: 'rest' },
      6: { name: 'Pull 2 + Legs', isTraining: true, color: 'pull', typeKey: 'pull2legs' },
    },
    dateWorkoutType: {},
    trainSchedule: [
      { id: uid(), time: '07:30', title: 'Sabah Supplement', pills: [{ t: 'Vitamin C', c: 'supp' }, { t: 'Omega-3', c: 'supp' }, { t: 'Kreatin', c: 'supp' }] },
      { id: uid(), time: '08:00', title: 'Kahvaltı', pills: [{ t: 'Kahvaltı', c: 'food' }] },
      { id: uid(), time: '12:30', title: 'Öğle', pills: [{ t: 'Öğle Yemeği', c: 'food' }] },
      { id: uid(), time: '16:00', title: 'Pre-Workout', pills: [{ t: 'Pre-Workout', c: 'supp' }, { t: 'Kreatin', c: 'supp' }] },
      { id: uid(), time: '17:00', title: '🏋 Antrenman', pills: [{ t: '{GÜN}', c: 'train' }] },
      { id: uid(), time: '18:30', title: '🚴 Cardio', pills: [{ t: '20–25 dk', c: 'cardio' }] },
      { id: uid(), time: '19:00', title: 'Post-Workout', pills: [{ t: 'Whey Protein', c: 'supp' }, { t: 'Muz', c: 'food' }] },
      { id: uid(), time: '20:00', title: 'Akşam Yemeği', pills: [{ t: 'Akşam Yemeği', c: 'food' }] },
      { id: uid(), time: '23:00', title: 'Uyku Öncesi', pills: [{ t: 'Magnesium', c: 'supp' }] },
    ],
    restSchedule: [
      { id: uid(), time: '08:00', title: 'Kahvaltı', pills: [{ t: 'Kahvaltı', c: 'food' }, { t: 'Vitamin C', c: 'supp' }, { t: 'Omega-3', c: 'supp' }] },
      { id: uid(), time: '12:30', title: 'Öğle', pills: [{ t: 'Öğle Yemeği', c: 'food' }] },
      { id: uid(), time: '15:00', title: 'Ara Öğün', pills: [{ t: 'Ara Öğün', c: 'food' }] },
      { id: uid(), time: '19:30', title: 'Akşam Yemeği', pills: [{ t: 'Akşam Yemeği', c: 'food' }] },
      { id: uid(), time: '23:00', title: 'Uyku Öncesi', pills: [{ t: 'Magnesium', c: 'supp' }] },
    ],
    workoutTypes: {
      push: [
        { id: 'p1_1', name: 'Plate Loaded Chest Press', note: '', sets: 2, reps: '5-6', warm: 'Rir1' },
        { id: 'p1_2', name: 'Smith Machine Low Incline Press', note: '', sets: 2, reps: '5-6', warm: 'Rir1' },
        { id: 'p1_3', name: 'Chest Fly Machine', note: '', sets: 1, reps: '6-8', warm: 'Failure' },
        { id: 'p1_4', name: 'Shoulder Press Machine', note: '', sets: 2, reps: '6-8', warm: 'Rir1' },
        { id: 'p1_5', name: 'Lateral Raise', note: '', sets: 3, reps: '8-10', warm: 'Failure' },
        { id: 'p1_6', name: 'Triceps Pushdown', note: '', sets: 2, reps: '6-8', warm: 'Failure' },
        { id: 'p1_7', name: 'Overhead Rope Extension', note: '', sets: 2, reps: '8-10', warm: 'Failure' },
      ],
      pull: [
        { id: 'pu1_1', name: 'Lat Pulldown', note: '', sets: 2, reps: '6-8', warm: 'Rir1-Failure' },
        { id: 'pu1_2', name: 'Plate Loaded Wide Grip Row', note: '', sets: 3, reps: '6-8', warm: 'Rir1-Failure' },
        { id: 'pu1_3', name: 'Cable Row', note: '', sets: 1, reps: '8-10', warm: 'Failure' },
        { id: 'pu1_4', name: 'Incline Dumbbell Curl', note: '', sets: 2, reps: '6-8', warm: 'Failure' },
        { id: 'pu1_5', name: 'Cable Curl', note: '', sets: 2, reps: '6-8', warm: 'Failure' },
        { id: 'pu1_6', name: 'Hammer Curl', note: 'Super Set → Reverse Barbell Curl', sets: 2, reps: '8-10', warm: 'Failure' },
      ],
      legs: [
        { id: 'l1_1', name: 'Leg Press', note: '— LEGS —', sets: 2, reps: '6-8', warm: 'Rir1-2' },
        { id: 'l1_2', name: 'Smith Machine Squat', note: '', sets: 2, reps: '6-8', warm: 'Rir1-2' },
        { id: 'l1_3', name: 'Leg Extension', note: '', sets: 2, reps: '8-10', warm: 'Failure' },
        { id: 'l1_4', name: 'Seated Leg Curl', note: '', sets: 3, reps: '8-10', warm: 'Rir1' },
        { id: 'p2_1', name: 'Shoulder Press Machine', note: '— PUSH 2 —', sets: 2, reps: '6-8', warm: 'Rir1' },
        { id: 'p2_2', name: 'Lateral Raise', note: '', sets: 3, reps: '8-10', warm: 'Failure' },
        { id: 'p2_3', name: 'Smith Machine Low Incline Press', note: '', sets: 2, reps: '5-6', warm: 'Rir1' },
        { id: 'p2_4', name: 'Chest Fly Machine', note: '', sets: 2, reps: '6-8', warm: 'Failure' },
        { id: 'p2_5', name: 'Cable Rear Delt Fly', note: '', sets: 2, reps: '8-10', warm: 'Failure' },
        { id: 'p2_6', name: 'Triceps Pushdown', note: '', sets: 2, reps: '6-8', warm: 'Failure' },
        { id: 'p2_7', name: 'Overhead Rope Extension', note: '', sets: 2, reps: '8-10', warm: 'Failure' },
      ],
      pull2legs: [
        { id: 'pu2_1', name: 'Plate Loaded Wide Grip Row', note: '', sets: 3, reps: '6-8', warm: 'Rir1-Failure' },
        { id: 'pu2_2', name: 'Lat Pulldown', note: '', sets: 3, reps: '6-8', warm: 'Rir1-Failure' },
        { id: 'pu2_3', name: 'Romanian Deadlift', note: '', sets: 2, reps: '5-6', warm: 'Rir1-2' },
        { id: 'pu2_4', name: 'Cable Curl', note: '', sets: 2, reps: '6-8', warm: 'Failure' },
        { id: 'pu2_5', name: 'Hammer Curl', note: 'Super Set → Reverse Barbell Curl', sets: 2, reps: '8-10', warm: 'Failure' },
        { id: 'pu2_6', name: 'Leg Extension', note: '', sets: 2, reps: '6-8', warm: 'Failure' },
        { id: 'pu2_7', name: 'Seated Leg Curl', note: '', sets: 1, reps: '8-10', warm: 'Failure' },
      ],
      rest: [],
    },
    trainMeals: [
      { id: uid(), time: '08:00', title: 'Kahvaltı', body: '5 yumurta beyazı + 1 tam\n60g yulaf\n1 muz', macro: '~480 kcal | P:40g' },
      { id: uid(), time: '12:30', title: 'Öğle', body: '200g tavuk göğsü\n150g pirinç\nSalata', macro: '~520 kcal | P:55g' },
      { id: uid(), time: '16:00', title: 'Pre-Workout', body: '60g rice cream\n1 muz', macro: '~300 kcal | K:65g' },
      { id: uid(), time: '19:00', title: 'Post-Workout', body: '40g whey protein\n1 muz', macro: '~250 kcal | P:38g' },
      { id: uid(), time: '20:00', title: 'Akşam', body: '200g et / balık\n200g patates\nSebze', macro: '~550 kcal | P:50g' },
      { id: uid(), time: '23:00', title: 'Gece', body: '200g süzme peynir', macro: '~180 kcal | P:28g' },
    ],
    restMeals: [
      { id: uid(), time: '08:00', title: 'Kahvaltı', body: '4 yumurta + 1 tam\n60g yulaf\n1 muz', macro: '~420 kcal | P:35g' },
      { id: uid(), time: '12:30', title: 'Öğle', body: '200g tavuk\n100g pirinç\nSalata', macro: '~430 kcal | P:52g' },
      { id: uid(), time: '15:00', title: 'Ara Öğün', body: '200g süzme peynir\nBadem', macro: '~260 kcal | P:30g' },
      { id: uid(), time: '19:30', title: 'Akşam', body: '200g balık / tavuk\nBol sebze\nPatates', macro: '~420 kcal | P:48g' },
      { id: uid(), time: '23:00', title: 'Gece', body: '150g Yunan yoğurdu', macro: '~130 kcal | P:18g' },
    ],
    macros: {
      train: { kcal: '~2500', protein: '~200g', carb: '~250g', fat: '<70g' },
      rest: { kcal: '~2000', protein: '~180g', carb: '~200g', fat: '<60g' },
    },
    measurements: [],
    workoutLogs: {},
    checks: {},
    settings: { restSec: 90 },
  };
}

/** Yedeğin iç yapısını denetle. Geçersizse açıklama, geçerliyse null. */
export function validateLegacy(p: unknown): string | null {
  if (!isObj(p)) return 'Geçersiz yedek dosyası';
  const schema: Record<string, (v: unknown) => boolean> = {
    days: isObj, workoutTypes: isObj, workouts: isObj, macros: isObj, dateWorkoutType: isObj,
    workoutLogs: isObj, trainSchedule: Array.isArray, restSchedule: Array.isArray,
    trainMeals: Array.isArray, restMeals: Array.isArray, measurements: Array.isArray,
    checks: isObj, settings: isObj, archivedExercises: isObj,
  };
  const present = Object.keys(schema).filter(k => k in p);
  if (!present.length) return 'Yedek dosyası tanınmadı';
  const bad = present.find(k => !schema[k](p[k]));
  if (bad) return `Yedekte "${bad}" alanı bozuk`;
  const exList = (v: unknown) => Array.isArray(v) && v.every(ex => isObj(ex) && typeof ex.name === 'string' && ex.id != null);
  if (p.workoutTypes && !Object.values(p.workoutTypes).every(exList)) return 'Yedekte egzersiz listesi bozuk';
  if (p.workouts && !Object.values(p.workouts).every(exList)) return 'Yedekte egzersiz listesi bozuk';
  if (p.days && !Object.values(p.days).every(isObj)) return 'Yedekte gün listesi bozuk';
  for (const k of ['trainSchedule', 'restSchedule'])
    if (p[k] && !p[k].every((it: unknown) => isObj(it) && Array.isArray(it.pills || []))) return 'Yedekte zamanlama bozuk';
  for (const k of ['trainMeals', 'restMeals'])
    if (p[k] && !p[k].every(isObj)) return 'Yedekte öğün listesi bozuk';
  if (p.measurements && !p.measurements.every((m: unknown) => isObj(m) && typeof m.date === 'string')) return 'Yedekte ölçümler bozuk';
  if (p.workoutLogs && !Object.values(p.workoutLogs).every(arr => Array.isArray(arr) && arr.every(e => isObj(e) && typeof e.date === 'string')))
    return 'Yedekte antrenman kayıtları bozuk';
  return null;
}

/** Eski biçimleri taşı, eksik alanları tamamla. Nesneyi yerinde değiştirir ve döndürür. */
export function normalizeLegacy(p: Legacy): Legacy {
  const def = defaultLegacy();
  if (isObj(p.workouts) && !isObj(p.workoutTypes)) {
    p.workoutTypes = {
      push: p.workouts[1] || [], pull: p.workouts[2] || [], legs: p.workouts[3] || [],
      pull2legs: p.workouts[6] || [], rest: [],
    };
    p.dateWorkoutType = {};
    const typeKeyMap: Record<number, string> = { 0: 'rest', 1: 'push', 2: 'pull', 3: 'legs', 4: 'rest', 5: 'rest', 6: 'pull2legs' };
    if (isObj(p.days)) Object.entries(typeKeyMap).forEach(([dow, tk]) => { if (isObj(p.days[dow])) p.days[dow].typeKey = tk; });
  }
  delete p.workouts;
  if (!isObj(p.days)) p.days = def.days;
  for (let dow = 0; dow < 7; dow++) {
    if (!isObj(p.days[dow])) p.days[dow] = def.days[dow];
    if (!(p.days[dow].typeKey in WORKOUT_TYPE_META)) p.days[dow].typeKey = def.days[dow].typeKey;
  }
  if (!isObj(p.workoutTypes)) p.workoutTypes = {};
  TYPE_KEYS.forEach(k => { if (!Array.isArray(p.workoutTypes[k])) p.workoutTypes[k] = []; });
  for (const k of ['trainSchedule', 'restSchedule', 'trainMeals', 'restMeals'])
    if (!Array.isArray(p[k])) p[k] = def[k];
  if (!isObj(p.checks)) p.checks = {};
  [...p.trainSchedule, ...p.restSchedule].forEach((it: Legacy) => {
    if (!it.id) it.id = uid();
    if (!Array.isArray(it.pills)) it.pills = [];
    // Eski tikler sıra numarasıyla tutuluyordu (<öğe>_<sıra>) → takviyenin kendi id'si
    it.pills.forEach((pl: Legacy, pi: number) => {
      if (pl.id) return;
      pl.id = 'p' + uid() + pi;
      const oldK = `${it.id}_${pi}`, newK = `${it.id}_${pl.id}`;
      Object.values(p.checks).forEach((c: any) => { if (isObj(c) && c[oldK]) { c[newK] = c[oldK]; delete c[oldK]; } });
    });
  });
  [...p.trainMeals, ...p.restMeals].forEach((m: Legacy) => { if (!m.id) m.id = uid(); });
  if (!isObj(p.macros)) p.macros = def.macros;
  for (const k of ['train', 'rest']) if (!isObj(p.macros[k])) p.macros[k] = def.macros[k];
  if (!isObj(p.dateWorkoutType)) p.dateWorkoutType = {};
  if (!Array.isArray(p.measurements)) p.measurements = [];
  if (!isObj(p.workoutLogs)) p.workoutLogs = {};
  Object.keys(p.workoutLogs).forEach(k => { if (!Array.isArray(p.workoutLogs[k])) delete p.workoutLogs[k]; });
  if (!isObj(p.settings)) p.settings = {};
  if (typeof p.settings.restSec !== 'number') p.settings.restSec = 90;
  if (!isObj(p.archivedExercises)) p.archivedExercises = {};
  return p;
}

/** Eski kayıtta "dolu" set sayısı (migrasyon doğrulaması için) */
export function legacyEntrySets(e: Legacy): Legacy[] {
  if (!e) return [];
  if (Array.isArray(e.sets) && e.sets.length) return e.sets;
  return e.weight != null ? [{ kg: String(e.weight), reps: '', done: true }] : [];
}
const filled = (s: Legacy) => !!(s.done || (s.kg !== '' && s.kg != null) || (s.reps !== '' && s.reps != null));

export function countLegacy(p: Legacy): { sessions: number; sets: number; measurements: number } {
  const dates = new Set<string>();
  let sets = 0;
  Object.values(p.workoutLogs || {}).forEach((arr: any) => (arr || []).forEach((e: Legacy) => {
    const n = legacyEntrySets(e).filter(filled).length;
    if (n) { dates.add(e.date); sets += n; }
  }));
  return { sessions: dates.size, sets, measurements: (p.measurements || []).length };
}
export { filled as legacySetFilled };

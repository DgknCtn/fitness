import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { convertLegacy, countV4, exerciseIdFor } from '../../src/domain/convert';
import { normalizeLegacy, countLegacy, validateLegacy, defaultLegacy } from '../../src/domain/legacy';

const load = (n: string) => JSON.parse(readFileSync(new URL(`../fixtures/${n}`, import.meta.url), 'utf8'));

describe('spor_v3 → v4 dönüşümü', () => {
  it('oturum, set ve ölçüm sayıları eşit', () => {
    const p = normalizeLegacy(load('spor_v3.sample.json'));
    const before = countLegacy(p);
    const d = convertLegacy(p);
    expect(countV4(d)).toEqual(before);
    expect(before).toEqual({ sessions: 5, sets: 12, measurements: 3 });
  });

  it('deterministik: ikinci dönüşüm aynı kimlikleri üretir', () => {
    const a = convertLegacy(normalizeLegacy(load('spor_v3.sample.json')));
    const b = convertLegacy(normalizeLegacy(load('spor_v3.sample.json')));
    expect(b.sessions.map(s => s.id)).toEqual(a.sessions.map(s => s.id));
    expect(b.sets.map(s => s.id)).toEqual(a.sets.map(s => s.id));
    expect(b.exercises.map(e => e.id)).toEqual(a.exercises.map(e => e.id));
  });

  it('aynı adlı hareketler tek egzersize bağlanır', () => {
    const d = convertLegacy(normalizeLegacy(load('spor_v3.sample.json')));
    const lat = d.exercises.filter(e => e.name === 'Test Lateral Raise');
    expect(lat).toHaveLength(1);
    const push = d.templates.find(t => t.id === 'push')!;
    const legs = d.templates.find(t => t.id === 'legs')!;
    expect(push.items[1].exerciseId).toBe(legs.items[1].exerciseId);
    expect(d.sets.filter(s => s.exerciseId === lat[0].id)).toHaveLength(6);
  });

  it('tekrar aralığı ve RIR ayrışır', () => {
    const d = convertLegacy(normalizeLegacy(load('spor_v3.sample.json')));
    const it0 = d.templates.find(t => t.id === 'push')!.items[0];
    expect(it0).toMatchObject({ id: 'x_press', sets: 2, repMin: 6, repMax: 8, targetRir: 'Rir1' });
  });

  it('yalnızca ağırlığı olan eski kayıt tamamlanmış tek set olur', () => {
    const d = convertLegacy(normalizeLegacy(load('spor_v3.sample.json')));
    const s = d.sets.filter(x => x.sessionId === 's_2026-11-16');
    expect(s).toEqual([expect.objectContaining({ kg: 10, reps: null, done: true })]);
  });

  it('geçmiş oturumun planı yalnızca kayıtlı hareketlerden oluşur', () => {
    const d = convertLegacy(normalizeLegacy(load('spor_v3.sample.json')));
    const s = d.sessions.find(x => x.date === '2026-11-30')!;
    expect(s.templateId).toBe('push');
    expect(s.plan.map(i => i.id)).toEqual(['x_press', 'x_lat']);
  });

  it('programda olmayan kayıt arşivlenmiş egzersiz olur', () => {
    const p = load('spor_v3.sample.json');
    p.workoutLogs.x_gone = [{ date: '2026-10-01', weight: 40, sets: [] }];
    p.archivedExercises = { x_gone: { name: 'Eski Hareket' } };
    const d = convertLegacy(normalizeLegacy(p));
    expect(d.exercises.find(e => e.id === exerciseIdFor('Eski Hareket'))).toMatchObject({ archived: true });
  });

  it('ölçümler sayıya çevrilir', () => {
    const d = convertLegacy(normalizeLegacy(load('spor_v3.sample.json')));
    expect(d.measurements[0]).toMatchObject({ id: 'm1', kilo: 80.4, bel: 84 });
  });

  it('tikler korunur', () => {
    const d = convertLegacy(normalizeLegacy(load('spor_v3.sample.json')));
    expect(d.checks).toHaveLength(3);
    expect(d.checks.some(c => c.key === 'meal_tm1')).toBe(true);
  });

  it('eski workouts biçimi dönüşür', () => {
    const p = load('spor_v3.legacy-workouts.json');
    expect(validateLegacy(p)).toBeNull();
    const d = convertLegacy(normalizeLegacy(p));
    expect(d.templates.find(t => t.id === 'push')!.items[0].id).toBe('o_press');
    expect(countV4(d)).toEqual({ sessions: 1, sets: 1, measurements: 1 });
  });

  it('süperset notu gerçek harekete dönüşür', () => {
    const d = convertLegacy(normalizeLegacy(load('spor_v3.sample.json')));
    const pull = d.templates.find(t => t.id === 'pull')!;
    expect(pull.items.map(i => i.id)).toEqual(['x_row', 'x_ham', 'x_ham_ss']);
    expect(pull.items[1]).toMatchObject({ supersetGroup: 'x_ham' });
    expect(pull.items[1].note).toBeUndefined();
    expect(pull.items[2]).toMatchObject({ supersetGroup: 'x_ham', sets: 2, repMin: 8, repMax: 10 });
    expect(d.exercises.find(e => e.id === pull.items[2].exerciseId)!.name).toBe('Test Reverse Curl');
  });

  it('varsayılan veri dönüşür', () => {
    const d = convertLegacy(normalizeLegacy(defaultLegacy()));
    expect(d.templates.find(t => t.id === 'legs')!.items).toHaveLength(11);
    expect(d.settings[0].gyms.map(g => g.name)).toEqual(['MacFit', 'Akyurt']);
  });
});

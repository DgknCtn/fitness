import { describe, it, expect } from 'vitest';
import { suggest, isStalled, type PSession } from '../../src/domain/progression';

const ses = (date: string, sets: [number, number, boolean?, ('warmup' | 'work')?][]): PSession => ({
  date, sets: sets.map(([kg, reps, done = true, kind = 'work']) => ({ kg, reps, done, kind })),
});
const T = { sets: 2, repMin: 6, repMax: 8 };

describe('çift ilerleme', () => {
  it('kayıt yoksa öneri yok', () => {
    expect(suggest([], T, 2.5)).toBeNull();
    expect(suggest([ses('2026-12-01', [[60, 8, false]])], T, 2.5)).toBeNull();
  });

  it('bütün setler repMax → kg + artış, hedef repMin', () => {
    const s = suggest([ses('2026-12-01', [[60, 8], [60, 8]])], T, 2.5)!;
    expect(s).toMatchObject({ kg: 62.5, reps: [6, 6], rule: 'up' });
    expect(s.reason).toBe('Geçen sefer 2×8 tamam, +2,5 kg');
  });

  it('bir set repMin altında → kg aynı, hedef repMin', () => {
    const s = suggest([ses('2026-12-01', [[60, 7], [60, 5]])], T, 2.5)!;
    expect(s).toMatchObject({ kg: 60, reps: [6, 6], rule: 'below' });
  });

  it('aksi halde → kg aynı, önceki tekrar + 1 (repMax üstüne çıkmaz)', () => {
    const s = suggest([ses('2026-12-01', [[60, 8], [60, 6]])], T, 2.5)!;
    expect(s).toMatchObject({ kg: 60, reps: [8, 7], rule: 'reps' });
    expect(s.reason).toBe('Geçen sefer 8·6, her sette +1 tekrar');
  });

  it('eksik set sayısıyla repMax → artış yok', () => {
    const s = suggest([ses('2026-12-01', [[60, 8]])], T, 2.5)!;
    expect(s.rule).toBe('reps');
  });

  it('ısınma ve tamamlanmamış setler sayılmaz', () => {
    const s = suggest([ses('2026-12-01', [[30, 12, true, 'warmup'], [60, 8], [60, 8], [200, 1, false]])], T, 2.5)!;
    expect(s).toMatchObject({ kg: 62.5, rule: 'up' });
  });

  it('en ağır kg esas alınır', () => {
    const s = suggest([ses('2026-12-01', [[62.5, 6], [55, 10]])], T, 2.5)!;
    expect(s).toMatchObject({ kg: 62.5, reps: [7, 7], rule: 'reps' });
  });

  it('en yeni kayıtlı antrenman kullanılır', () => {
    const s = suggest([ses('2026-12-08', [[65, 6], [65, 6]]), ses('2026-12-01', [[60, 8], [60, 8]])], T, 2.5)!;
    expect(s.kg).toBe(65);
  });

  it('artış adımı 0 ise kg artmaz', () => {
    const s = suggest([ses('2026-12-01', [[0, 8], [0, 8]])], T, 0)!;
    expect(s.kg).toBe(0);
    expect(s.reason).toContain('tekrar artır');
  });
});

describe('takıldı', () => {
  const same = (d: string) => ses(d, [[60, 6], [60, 6]]);
  it('üst üste 3 antrenmanda gelişme yoksa işaretlenir, kg düşürülmez', () => {
    const list = [same('2026-12-22'), same('2026-12-15'), same('2026-12-08'), same('2026-12-01')];
    expect(isStalled(list)).toBe(true);
    const s = suggest(list, T, 2.5)!;
    expect(s.stalled).toBe(true);
    expect(s.kg).toBe(60);
  });
  it('arada gelişme varsa işaretlenmez', () => {
    const list = [same('2026-12-22'), same('2026-12-15'), ses('2026-12-08', [[60, 6], [60, 6]]), ses('2026-12-01', [[60, 6], [60, 5]])];
    expect(isStalled(list)).toBe(false);
  });
  it('4 antrenmandan azsa işaretlenmez', () => {
    expect(isStalled([same('2026-12-15'), same('2026-12-08'), same('2026-12-01')])).toBe(false);
  });
  it('kg artışı gelişme sayılır', () => {
    expect(isStalled([ses('2026-12-22', [[62.5, 5]]), same('2026-12-15'), same('2026-12-08'), same('2026-12-01')])).toBe(false);
  });
});

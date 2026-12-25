import { describe, it, expect } from 'vitest';
import { e1rm, volume, sessionPRs, records, exerciseSeries, weeklySetsByMuscle, movingAvg7, weeklyChange, weekSummary, type SSet } from '../../src/domain/stats';

const w = (kg: number, reps: number, done = true, kind: SSet['kind'] = 'work'): SSet => ({ kg, reps, done, kind });

describe('Epley 1RM', () => {
  it('bilinen örnekler', () => {
    expect(e1rm(100, 10)).toBe(133.3);
    expect(e1rm(60, 5)).toBe(70);
    expect(e1rm(80, 1)).toBe(80);
  });
  it('12 tekrardan sonra hesaplanmaz', () => {
    expect(e1rm(50, 12)).toBe(70);
    expect(e1rm(50, 13)).toBeNull();
    expect(e1rm(50, 0)).toBeNull();
  });
});

describe('hacim', () => {
  it('yalnızca tamamlanan çalışma setleri', () => {
    expect(volume([w(60, 8), w(60, 6), w(200, 1, false), w(20, 10, true, 'warmup')])).toBe(840);
  });
});

describe('oturum rekorları', () => {
  it('ağırlık rekoru', () => {
    const pr = sessionPRs([w(65, 5)], [w(62.5, 8), w(60, 8)]);
    expect(pr.map(p => p.kind)).toEqual(['weight']);
    expect(pr[0]).toMatchObject({ kg: 65, prev: 62.5 });
  });
  it('aynı kg daha çok tekrar', () => {
    const pr = sessionPRs([w(60, 9)], [w(60, 8)]);
    expect(pr.find(p => p.kind === 'reps')).toMatchObject({ kg: 60, reps: 9, prev: 8 });
    expect(pr.find(p => p.kind === 'e1rm')).toBeTruthy();
  });
  it('ilk kez yapılan harekette rekor yok', () => {
    expect(sessionPRs([w(60, 8)], [])).toEqual([]);
  });
  it('gerileme rekor değil', () => {
    expect(sessionPRs([w(60, 6)], [w(60, 8)])).toEqual([]);
  });
});

describe('tüm zamanlar', () => {
  const sessions = [
    { id: 'a', date: '2026-11-01', sets: [w(60, 8), w(60, 7)] },
    { id: 'b', date: '2026-11-08', sets: [w(62.5, 6), w(60, 9)] },
    { id: 'c', date: '2026-11-15', sets: [w(70, 1, false)] },
  ];
  it('rekorlar', () => {
    const r = records(sessions);
    expect(r.maxKg).toMatchObject({ kg: 62.5, reps: 6, date: '2026-11-08' });
    expect(r.bestE1rm).toMatchObject({ value: 78, kg: 60, reps: 9 });
    expect(r.repsAtKg.find(x => x.kg === 60)).toMatchObject({ reps: 9 });
  });
  it('seri: tamamlanmamış oturum atlanır', () => {
    const s = exerciseSeries(sessions);
    expect(s.map(p => p.date)).toEqual(['2026-11-01', '2026-11-08']);
    expect(s[1]).toMatchObject({ topKg: 62.5, volume: 62.5 * 6 + 60 * 9 });
  });
});

describe('haftalık', () => {
  it('kas grubu başına çalışma seti', () => {
    const r = weeklySetsByMuscle([
      { date: '2026-12-07', muscle: 'chest', s: w(60, 8) },
      { date: '2026-12-07', muscle: 'chest', s: w(60, 8) },
      { date: '2026-12-09', muscle: 'back', s: w(50, 8) },
      { date: '2026-12-09', muscle: 'back', s: w(50, 8, false) },
      { date: '2026-12-14', muscle: 'back', s: w(50, 8) },
    ], '2026-12-07');
    expect(r).toEqual({ chest: 2, back: 1 });
  });
  it('7 günlük ortalama takvim gününe göre', () => {
    const a = movingAvg7([{ date: '2026-12-01', v: 80 }, { date: '2026-12-03', v: 82 }, { date: '2026-12-10', v: 79 }]);
    expect(a.map(p => p.v)).toEqual([80, 81, 79]);
  });
  it('haftalık değişim', () => {
    const pts = [{ date: '2026-12-01', v: 81 }, { date: '2026-12-05', v: 81 }, { date: '2026-12-10', v: 80 }, { date: '2026-12-14', v: 80 }];
    expect(weeklyChange(pts, '2026-12-14')).toBe(-1);
    expect(weeklyChange(pts.slice(2), '2026-12-14')).toBeNull();
  });
  it('hafta özeti', () => {
    const s = weekSummary([
      { id: '1', date: '2026-12-07', sets: [w(100, 10)] },
      { id: '2', date: '2026-12-02', sets: [w(100, 8)] },
    ], '2026-12-09');
    expect(s).toMatchObject({ weekStart: '2026-12-07', sessions: 1, volume: 1000, prevVolume: 800, volumeDelta: 25 });
  });
});

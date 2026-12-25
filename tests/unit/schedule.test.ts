import { describe, it, expect } from 'vitest';
import { morningFrom, minsToTime, workoutAnchor } from '../../src/domain/schedule';
import type { ScheduleItem } from '../../src/domain/types';

const it_ = (id: string, time: string, title: string, c?: string): ScheduleItem =>
  ({ id, dayKind: 'train', time, title, pills: c ? [{ id: id + 'p', t: 'x', c }] : [] });

const train = [
  it_('a', '08:30', 'Kahvaltı', 'food'),
  it_('b', '15:30', 'Pre-Workout', 'supp'),
  it_('c', '17:00', 'Antrenman', 'train'),
  it_('d', '19:00', 'Post-Workout', 'supp'),
  it_('e', '23:00', 'Uyku'),
];

describe('sabah şablonu', () => {
  it('saat biçimi', () => {
    expect(minsToTime(7 * 60 + 5)).toBe('07:05');
    expect(minsToTime(-30)).toBe('23:30');
  });
  it('antrenman öğesi bulunur', () => {
    expect(workoutAnchor(train)!.id).toBe('c');
  });
  it('antrenman bloğu 07:00\'a kayar, diğerleri yerinde kalır', () => {
    const am = morningFrom(train);
    const byTitle = Object.fromEntries(am.map(i => [i.title, i.time]));
    expect(byTitle).toEqual({ 'Pre-Workout': '05:30', Antrenman: '07:00', 'Kahvaltı': '08:30', 'Post-Workout': '09:00', Uyku: '23:00' });
    expect(am.map(i => i.time)).toEqual(['05:30', '07:00', '08:30', '09:00', '23:00']);
  });
  it('yeni kimlik ve tür', () => {
    const am = morningFrom(train);
    expect(am.every(i => i.dayKind === 'train_am' && i.id.endsWith('_am'))).toBe(true);
    expect(am.find(i => i.title === 'Antrenman')!.pills[0].id).toBe('cp_am');
  });
  it('antrenman öğesi yoksa saatler aynı kalır', () => {
    const am = morningFrom([it_('a', '08:30', 'Kahvaltı')]);
    expect(am[0].time).toBe('08:30');
  });
});

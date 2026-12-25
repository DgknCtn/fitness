// Sabah antrenmanı şablonu: akşam şablonundaki antrenman bloğunu 07:00'a kaydırır.
import type { ScheduleItem } from './types';
import { timeToMins } from './dates';

const p2 = (n: number) => String(n).padStart(2, '0');
export const minsToTime = (m: number) => `${p2(Math.floor(((m % 1440) + 1440) % 1440 / 60))}:${p2(((m % 60) + 60) % 60)}`;

/** Antrenman öğesi: 'train' etiketli ya da başlığında "antrenman" geçen ilk öğe */
export function workoutAnchor(items: ScheduleItem[]): ScheduleItem | undefined {
  return items.find(i => i.pills.some(p => p.c === 'train')) || items.find(i => /antrenman/i.test(i.title));
}

/**
 * Akşam şablonundan sabah şablonu üretir.
 * Antrenmandan en çok 2 saat önce ve 3 saat sonra olan öğeler (pre/post, cardio) sabaha taşınır,
 * diğerleri saatinde kalır. Kimlikler yenidir (tikler karışmasın).
 */
export function morningFrom(train: ScheduleItem[], at = '07:00', newId: (old: string) => string = o => `${o}_am`): ScheduleItem[] {
  const anchor = workoutAnchor(train);
  const shift = anchor ? timeToMins(at) - timeToMins(anchor.time) : 0;
  const t0 = anchor ? timeToMins(anchor.time) : 0;
  return train.map(it => {
    const m = timeToMins(it.time);
    const inBlock = anchor && m >= t0 - 120 && m <= t0 + 180;
    return {
      ...it, id: newId(it.id), dayKind: 'train_am' as const,
      time: inBlock ? minsToTime(m + shift) : it.time,
      pills: it.pills.map(p => ({ ...p, id: newId(p.id) })),
    };
  }).sort((a, b) => timeToMins(a.time) - timeToMins(b.time));
}

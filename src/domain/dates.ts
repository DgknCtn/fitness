// Tarihler her zaman yerel saatle YYYY-MM-DD. toISOString() kullanılmaz (UTC kayması).

export const DAYS_TR = ['Paz', 'Pzt', 'Sal', 'Çar', 'Per', 'Cum', 'Cmt'];
export const DAYS_LONG = ['Pazar', 'Pazartesi', 'Salı', 'Çarşamba', 'Perşembe', 'Cuma', 'Cumartesi'];
export const MONTHS_TR = ['Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran', 'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık'];

const p2 = (n: number) => String(n).padStart(2, '0');

export function toDateStr(d: Date): string {
  return `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`;
}
export function todayStr(): string { return toDateStr(new Date()); }

/** Öğlen saatine sabitlenmiş Date: yaz saati geçişlerinde gün kaymaz */
export function parseDate(s: string): Date { return new Date(s + 'T12:00:00'); }
export function dowOf(s: string): number { return parseDate(s).getDay(); }

export function addDays(s: string, n: number): string {
  const d = parseDate(s);
  d.setDate(d.getDate() + n);
  return toDateStr(d);
}
export function daysBetween(a: string, b: string): number {
  return Math.round((parseDate(b).getTime() - parseDate(a).getTime()) / 86400000);
}
/** Haftanın pazartesisi */
export function mondayOf(s: string): string {
  const dow = dowOf(s);
  return addDays(s, dow === 0 ? -6 : 1 - dow);
}
export function weekDates(s: string): string[] {
  const m = mondayOf(s);
  return Array.from({ length: 7 }, (_, i) => addDays(m, i));
}
/** Ayın takvim ızgarası (pazartesi başlangıçlı, 6 hafta) */
export function monthGrid(year: number, month: number): string[] {
  const first = toDateStr(new Date(year, month, 1, 12));
  const start = mondayOf(first);
  return Array.from({ length: 42 }, (_, i) => addDays(start, i));
}

export function fmtDate(s: string): string {
  const [, mo, d] = s.split('-');
  return `${parseInt(d)} ${MONTHS_TR[parseInt(mo) - 1].slice(0, 3)}`;
}
export function fmtDateLong(s: string): string {
  const [y, mo, d] = s.split('-');
  return `${parseInt(d)} ${MONTHS_TR[parseInt(mo) - 1]} ${y}`;
}
export function fmtSec(s: number): string {
  return `${Math.floor(s / 60)}:${p2(s % 60)}`;
}
export function fmtDuration(ms: number): string {
  const m = Math.round(ms / 60000);
  return m >= 60 ? `${Math.floor(m / 60)} sa ${m % 60} dk` : `${m} dk`;
}
export function timeToMins(t: string): number {
  const [h, m] = String(t).split(':').map(Number);
  return (h || 0) * 60 + (m || 0);
}
export function stamp(d = new Date()): string {
  return `${toDateStr(d)}_${p2(d.getHours())}${p2(d.getMinutes())}${p2(d.getSeconds())}`;
}

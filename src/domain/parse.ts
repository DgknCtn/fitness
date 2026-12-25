// Türkçe klavyede ondalık virgül gelir → nokta. Sayı değilse ("abc", "12abc") null.
export function num(v: unknown): number | null {
  const t = String(v == null ? '' : v).trim().replace(',', '.');
  if (!/^-?(\d+\.?\d*|\.\d+)$/.test(t)) return null;
  return parseFloat(t);
}

/** Boşsa '', geçersiz/aralık dışıysa null, geçerliyse sayı */
export function numIn(v: unknown, min: number, max: number, integer = false): number | '' | null {
  if (String(v == null ? '' : v).trim() === '') return '';
  const n = num(v);
  if (n == null || n < min || n > max) return null;
  if (integer && !Number.isInteger(n)) return null;
  return n;
}

export const SET_LIMITS = { kg: [0, 500], reps: [0, 100] } as const;

/** "6-8", "5–6", "8" → {min,max}; anlaşılmazsa 8-12 */
export function parseReps(s: unknown): { min: number; max: number } {
  const m = String(s ?? '').match(/(\d+)\s*(?:[-–—]\s*(\d+))?/);
  if (!m) return { min: 8, max: 12 };
  const a = parseInt(m[1]), b = m[2] ? parseInt(m[2]) : a;
  return { min: Math.min(a, b), max: Math.max(a, b) };
}
export function fmtReps(min: number, max: number): string {
  return min === max ? String(min) : `${min}-${max}`;
}

/** Sayıyı Türkçe biçimde göster: 62.5 → "62,5" değil, girişle tutarlı kalsın diye nokta */
export function fmtKg(n: number | null | undefined): string {
  if (n == null) return '';
  return String(Math.round(n * 100) / 100);
}

export function normName(s: string): string {
  return s.toLocaleLowerCase('tr-TR').trim().replace(/\s+/g, ' ');
}
export function slug(s: string): string {
  const map: Record<string, string> = { ç: 'c', ğ: 'g', ı: 'i', ö: 'o', ş: 's', ü: 'u' };
  return normName(s).replace(/[çğıöşü]/g, c => map[c]).replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'x';
}

export function uid(prefix = ''): string {
  return prefix + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
}

export const upperTR = (s: string) => s.toLocaleUpperCase('tr-TR');

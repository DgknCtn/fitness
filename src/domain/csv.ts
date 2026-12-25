// CSV: Excel/Sheets ile açılır. Türkçe Excel için ayraç ';', ondalık ','.
// Kullanıcı metni = + - @ ile başlıyorsa formül olarak çalışmasın diye başına ' eklenir.

export type Cell = string | number | boolean | null | undefined;

export function csvCell(v: Cell): string {
  if (v == null) return '';
  if (typeof v === 'number') return Number.isFinite(v) ? String(v).replace('.', ',') : '';
  if (typeof v === 'boolean') return v ? '1' : '0';
  let s = String(v);
  if (/^[=+\-@\t\r]/.test(s)) s = "'" + s;
  return /[;"\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

export function toCsv(header: string[], rows: Cell[][]): string {
  // BOM: Excel UTF-8'i (ş, ğ, ı) doğru açsın
  return '﻿' + [header, ...rows].map(r => r.map(csvCell).join(';')).join('\r\n') + '\r\n';
}

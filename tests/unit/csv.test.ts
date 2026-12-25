import { describe, it, expect } from 'vitest';
import { csvCell, toCsv } from '../../src/domain/csv';

describe('CSV', () => {
  it('ondalık virgül, boş değer', () => {
    expect(csvCell(62.5)).toBe('62,5');
    expect(csvCell(null)).toBe('');
    expect(csvCell(NaN)).toBe('');
  });
  it('ayraç ve tırnak kaçışı', () => {
    expect(csvCell('a;b')).toBe('"a;b"');
    expect(csvCell('5" bar')).toBe('"5"" bar"');
    expect(csvCell('satır\nsatır')).toBe('"satır\nsatır"');
  });
  it('formül enjeksiyonu engellenir', () => {
    expect(csvCell('=HYPERLINK("x")')).toBe('"\'=HYPERLINK(""x"")"');
    expect(csvCell('+90')).toBe("'+90");
    expect(csvCell('-3 kg')).toBe("'-3 kg");
  });
  it('başlık, BOM ve satır sonları', () => {
    expect(toCsv(['tarih', 'kg'], [['2026-12-01', 60]])).toBe('﻿tarih;kg\r\n2026-12-01;60\r\n');
  });
});

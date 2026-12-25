import { describe, it, expect } from 'vitest';
import { backupDue, backupAgeText } from '../../src/domain/backup-reminder';

const DAY = 86400000, now = Date.UTC(2026, 11, 26, 9);

describe('yedek hatırlatması', () => {
  it('kayıt yoksa uyarmaz', () => expect(backupDue({ hasData: false, now })).toBe(false));
  it('hiç yedek yoksa uyarır', () => expect(backupDue({ hasData: true, now })).toBe(true));
  it('7 günden yeniyse uyarmaz', () => expect(backupDue({ hasData: true, now, lastBackupAt: now - 6 * DAY })).toBe(false));
  it('7 gün geçtiyse uyarır', () => expect(backupDue({ hasData: true, now, lastBackupAt: now - 7 * DAY })).toBe(true));
  it('ertelendiyse uyarmaz, süre bitince uyarır', () => {
    expect(backupDue({ hasData: true, now, snoozeUntil: now + DAY })).toBe(false);
    expect(backupDue({ hasData: true, now, snoozeUntil: now - 1 })).toBe(true);
  });
  it('metin', () => {
    expect(backupAgeText(undefined, now)).toBe('Henüz yedek alınmadı');
    expect(backupAgeText(now - 3600000, now)).toBe('Son yedek: bugün');
    expect(backupAgeText(now - DAY, now)).toBe('Son yedek: dün');
    expect(backupAgeText(now - 9 * DAY, now)).toBe('Son yedek: 9 gün önce');
  });
});

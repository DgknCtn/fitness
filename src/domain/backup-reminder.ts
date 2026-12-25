// Yedek hatırlatması: son yedekten bu yana N gün geçtiyse (ya da hiç alınmadıysa ve kayıt varsa) uyar.
const DAY = 86400000;

export interface ReminderInput { lastBackupAt?: number; snoozeUntil?: number; hasData: boolean; now: number; days?: number }

export function backupDue({ lastBackupAt, snoozeUntil, hasData, now, days = 7 }: ReminderInput): boolean {
  if (!hasData) return false;
  if (snoozeUntil && now < snoozeUntil) return false;
  return !lastBackupAt || now - lastBackupAt >= days * DAY;
}

export function backupAgeText(lastBackupAt: number | undefined, now: number): string {
  if (!lastBackupAt) return 'Henüz yedek alınmadı';
  const d = Math.floor((now - lastBackupAt) / DAY);
  return d <= 0 ? 'Son yedek: bugün' : d === 1 ? 'Son yedek: dün' : `Son yedek: ${d} gün önce`;
}

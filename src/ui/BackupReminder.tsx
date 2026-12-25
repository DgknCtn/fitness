import { useStore } from '../db/store';
import { updateSettings } from '../db/actions';
import { backupDue, backupAgeText } from '../domain/backup-reminder';
import { shareBackup } from '../features/settings/SettingsPage';
import { Icon } from './icons';

/** Bugün ekranının üstünde: 7 gündür yedek alınmadıysa paylaşım menüsüyle yedek önerir */
export function BackupReminder() {
  const s = useStore();
  const st = s.settings.app;
  const now = Date.now();
  const hasData = Object.keys(s.sets).length > 0 || Object.keys(s.measurements).length > 0;
  if (!backupDue({ lastBackupAt: st.lastBackupAt, snoozeUntil: st.backupSnoozeUntil, hasData, now, days: st.backupReminderDays || 7 })) return null;
  return (
    <div class="backup-nudge" id="backup-nudge" role="status">
      <Icon name="alert" size={18} class="bn-icon" />
      <div class="flex-1">
        <div class="bn-title">Yedek zamanı</div>
        <div class="bn-sub">{backupAgeText(st.lastBackupAt, now)}. Veriler yalnızca bu telefonda.</div>
      </div>
      <button class="bn-btn primary" onClick={shareBackup}>Yedekle</button>
      <button class="bn-btn" aria-label="Yarın hatırlat" onClick={() => updateSettings({ backupSnoozeUntil: now + 86400000 })}><Icon name="x" size={18} /></button>
    </div>
  );
}

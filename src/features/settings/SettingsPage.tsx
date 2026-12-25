import { useStore, toData, getDb } from '../../db/store';
import { changeRestSec, replaceData, resetChecks, updateSettings } from '../../db/actions';
import { scheduleFor } from '../../db/queries';
import { makeBackup, parseBackup } from '../../db/backup';
import { fmtSec, todayStr, timeToMins } from '../../domain/dates';
import { convertLegacy } from '../../domain/convert';
import { normalizeLegacy, defaultLegacy } from '../../domain/legacy';
import { showToast } from '../../ui/toast';
import { openSheet } from '../../ui/sheet';
import { Icon } from '../../ui/icons';
import { backupAgeText } from '../../domain/backup-reminder';
import { getState } from '../../db/store';
import { setsCsv, measurementsCsv } from '../../db/progress';

export function downloadBackup(name = `spor-yedek-${todayStr()}.json`) {
  const json = JSON.stringify(makeBackup(toData()), null, 1);
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([json], { type: 'application/json' }));
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  updateSettings({ lastBackupAt: Date.now() });
}

export function downloadText(text: string, name: string, type = 'text/csv;charset=utf-8') {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([text], { type }));
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

export function exportData() {
  downloadBackup();
  showToast('✓ Veri dosyası indirildi');
}

/** Paylaşım menüsü (telefonda Drive / Dosyalar); yoksa indir */
export async function shareBackup() {
  const json = JSON.stringify(makeBackup(toData()), null, 1);
  const file = new File([json], `spor-yedek-${todayStr()}.json`, { type: 'application/json' });
  const nav = navigator as Navigator & { canShare?: (d: unknown) => boolean };
  if (nav.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file], title: 'Spor yedeği' });
      updateSettings({ lastBackupAt: Date.now() });
      showToast('✓ Yedek paylaşıldı');
      return;
    } catch (e) {
      if ((e as Error).name === 'AbortError') return;
    }
  }
  exportData();
}

export async function importFile(file: File) {
  const text = await file.text();
  const r = parseBackup(text);
  if (!r.ok) { showToast('Hata: ' + r.error); return; }
  try {
    // Üzerine yazmadan önce mevcut veriyi sakla
    await getDb()?.meta.put({ key: 'preImportBackup', value: makeBackup(toData()) });
    await replaceData(r.data);
    await getDb()?.meta.put({ key: 'migratedFromV3', value: { at: Date.now(), imported: true } });
  } catch {
    showToast('Hata: Yedek kaydedilemedi (depolama dolu olabilir)');
    return;
  }
  showToast('✓ Veri içe aktarıldı, yeniden yükleniyor...');
  setTimeout(() => location.reload(), 1500);
}

export function onImportChange(e: Event) {
  const inp = e.currentTarget as HTMLInputElement;
  const f = inp.files?.[0];
  inp.value = '';
  if (f) importFile(f);
}

// ── Bildirimler (yalnızca uygulama açıkken) ──
let notifTimers: ReturnType<typeof setTimeout>[] = [];
export function scheduleNotifications() {
  notifTimers.forEach(clearTimeout);
  notifTimers = [];
  if (!('Notification' in window) || Notification.permission !== 'granted' || !getState().settings.app?.notifications) return;
  const now = new Date(), mins = now.getHours() * 60 + now.getMinutes();
  for (const item of scheduleFor(getState(), todayStr())) {
    const delay = (timeToMins(item.time) - mins) * 60000;
    if (delay <= 0) continue;
    notifTimers.push(setTimeout(() => {
      const body = item.pills.map(p => p.t).join(' · ');
      navigator.serviceWorker?.controller?.postMessage({ type: 'NOTIFY', title: item.title, body })
        ?? new Notification(item.title, { body, icon: 'icon-192.png' });
    }, delay));
  }
}
async function toggleNotifications() {
  const on = !!getState().settings.app.notifications;
  if (on) { updateSettings({ notifications: false }); scheduleNotifications(); showToast('Bildirimler kapatıldı'); return; }
  if (!('Notification' in window)) { showToast('Bildirim desteklenmiyor'); return; }
  const perm = await Notification.requestPermission();
  if (perm !== 'granted') { showToast('İzin reddedildi'); return; }
  updateSettings({ notifications: true });
  scheduleNotifications();
  showToast('✓ Bildirimler açık');
}

/** Önce yedek indirilir, sonra onay istenir; GERİ AL da çalışır */
function openResetAll() {
  openSheet({
    title: 'Tüm verileri sıfırla',
    saveLabel: 'Yedeği indir ve sıfırla',
    render: () => <>
      <p class="confirm-text">Bütün antrenman kayıtları, ölçümler ve ayarlar silinip başlangıç programı yüklenecek.
        <b> Önce yedek dosyası indirilir.</b> Gerekirse Ayarlar › Yedekten içe aktar ile geri dönersin.</p>
      <label class="f-check"><input type="checkbox" id="reset-ok" /><span>Evet, hepsini silmek istiyorum</span></label>
    </>,
    onSave: () => {
      const ok = (document.getElementById('reset-ok') as HTMLInputElement).checked;
      if (!ok) { showToast('Onay kutusunu işaretle'); return false; }
      downloadBackup(`spor-yedek-sifirlama-oncesi-${todayStr()}.json`);
      replaceData(convertLegacy(normalizeLegacy(defaultLegacy()))).then(before =>
        showToast('Tüm veriler sıfırlandı', () => { replaceData(before); showToast('Geri alındı'); }));
    },
  });
}

export function SettingsPage() {
  const s = useStore();
  const st = s.settings.app;
  const notifOn = !!st.notifications && 'Notification' in window && Notification.permission === 'granted';
  return (
    <div class="page active" id="page-settings">
      <div class="header"><div class="header-left"><h1>AYARLAR</h1><div class="date-str">UYGULAMA AYARLARI</div></div></div>
      <div class="settings-content">
        <div class="setting-group">
          <div class="setting-group-title">BİLDİRİMLER</div>
          <div class="setting-row">
            <div><div class="setting-label">Hatırlatıcılar</div><div class="setting-sub">Yalnızca uygulama açıkken çalışır</div></div>
            <button class={`notif-btn${notifOn ? ' active' : ''}`} id="notif-btn2" onClick={toggleNotifications} aria-pressed={notifOn}>{notifOn ? 'Açık' : 'Aç'}</button>
          </div>
        </div>
        <div class="setting-group">
          <div class="setting-group-title">ANTRENMAN</div>
          <div class="setting-row">
            <div><div class="setting-label">Dinlenme süresi</div><div class="setting-sub">Set tamamlanınca sayaç başlar</div></div>
            <div class="stepper">
              <button onClick={() => changeRestSec(-15)} aria-label="15 saniye azalt">−</button>
              <span id="rest-sec-val">{fmtSec(st.restSec || 90)}</span>
              <button onClick={() => changeRestSec(15)} aria-label="15 saniye artır">+</button>
            </div>
          </div>
        </div>
        <button class="big-btn secondary with-icon w-full" onClick={() => showToast('Safari → Paylaş → Giriş Ekranına Ekle')}><Icon name="phone" size={16} /> Ana ekrana ekle</button>

        <div class="setting-group">
          <div class="setting-group-title">VERİ AKTARIMI</div>
          <div class="setting-row stack">
            <div class="setting-sub sm">Verilerini telefon ↔ bilgisayar arasında taşımak için kullan.</div>
            <div class="backup-age" id="backup-age">{backupAgeText(st.lastBackupAt, Date.now())}. 7 günde bir hatırlatılır.</div>
            <button class="big-btn primary flush with-icon" onClick={exportData}><Icon name="download" size={16} /> Yedeği indir</button>
            <button class="big-btn secondary flush with-icon" onClick={shareBackup}><Icon name="upload" size={16} /> Yedeği paylaş (Drive, Dosyalar)</button>
            <label class="big-btn secondary flush file-btn">
              <Icon name="upload" size={16} /> Yedekten içe aktar
              <input type="file" class="visually-hidden" accept=".json,application/json" onChange={onImportChange} />
            </label>
            <div class="f-row">
              <button id="csv-sets" class="big-btn secondary m-0" onClick={() => { downloadText(setsCsv(getState()), `spor-setler-${todayStr()}.csv`); showToast('✓ Setler CSV indirildi'); }}>Setler CSV</button>
              <button id="csv-measure" class="big-btn secondary m-0" onClick={() => { downloadText(measurementsCsv(getState()), `spor-olcumler-${todayStr()}.csv`); showToast('✓ Ölçümler CSV indirildi'); }}>Ölçümler CSV</button>
            </div>
          </div>
        </div>

        <div class="setting-group danger-zone" role="group" aria-labelledby="dz-title">
        <div class="setting-group-title" id="dz-title">TEHLİKELİ BÖLGE</div>
        <button class="big-btn danger" onClick={() => {
          const t = todayStr();
          const n = Object.values(getState().checks).filter(c => c.date === t).length;
          if (!n) { showToast('Bugün işaretlenmiş öğe yok'); return; }
          const undo = resetChecks(t);
          showToast(`${n} tik sıfırlandı`, () => { undo(); showToast('Geri alındı'); });
        }}>Bugünkü tikleri sıfırla</button>
        <button class="big-btn danger with-icon w-full" id="reset-all" onClick={openResetAll}><Icon name="alert" size={16} /> Tüm verileri sıfırla</button>
        </div>
      </div>
    </div>
  );
}

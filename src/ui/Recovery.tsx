import { Icon } from './icons';
import type { SporDB } from '../db/db';
import { parseBackup } from '../db/backup';
import { writeAll, startFresh } from '../db/migrate';
import { TABLES } from '../domain/types';
import { todayStr } from '../domain/dates';
import { Toast, showToast } from './toast';

/** Kayıt okunamadığında: hiçbir şey silinmez, kullanıcı karar verir (H2) */
export function Recovery({ raw, db }: { raw: string; db: SporDB }) {
  const download = () => {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([raw], { type: 'text/plain' }));
    a.download = `spor-bozuk-kayit-${todayStr()}.txt`;
    a.click();
  };
  const onFile = async (e: Event) => {
    const f = (e.currentTarget as HTMLInputElement).files?.[0];
    if (!f) return;
    const r = parseBackup(await f.text());
    if (!r.ok) { showToast('Hata: ' + r.error); return; }
    await db.transaction('rw', [...TABLES.map(t => db.table(t)), db.meta], async () => {
      await writeAll(db, r.data, true);
      await db.meta.put({ key: 'migratedFromV3', value: { at: Date.now(), imported: true } });
    });
    showToast('✓ Veri içe aktarıldı, yeniden yükleniyor...');
    setTimeout(() => location.reload(), 1200);
  };
  return (
    <>
      <div class="recovery show" id="recovery" role="alertdialog" aria-labelledby="recovery-title">
        <div class="recovery-box">
          <div class="recovery-title" id="recovery-title">Kayıt okunamadı</div>
          <div class="recovery-text">Cihazdaki veri bozuk görünüyor. Hiçbir şey silinmedi: bozuk kaydın bir kopyası cihazda saklandı. Yedeğin varsa içe aktar; yoksa bozuk kaydı indirip saklayabilirsin.</div>
          <label class="big-btn primary file-btn"><Icon name="download" size={16} /> Yedekten içe aktar
            <input type="file" class="visually-hidden" accept=".json,application/json" onChange={onFile} />
          </label>
          <button class="big-btn secondary" onClick={download}>Bozuk kaydı indir</button>
          <button class="big-btn danger" onClick={async () => { await startFresh(db); location.reload(); }}>Boş veriyle başla</button>
        </div>
      </div>
      <Toast />
    </>
  );
}

export function Fatal({ err }: { err: unknown }) {
  return (
    <div class="recovery show" role="alertdialog">
      <div class="recovery-box">
        <div class="recovery-title">Uygulama açılamadı</div>
        <div class="recovery-text">Tarayıcı veritabanı açılamadı ({String((err as Error)?.message || err)}). Gizli sekmede ya da depolama kapalıysa bu olur. Verin silinmedi.</div>
        <button class="big-btn secondary" onClick={() => location.reload()}>Yeniden dene</button>
      </div>
    </div>
  );
}

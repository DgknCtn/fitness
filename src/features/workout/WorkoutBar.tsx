import { useStore } from '../../db/store';
import { sessionFor, sessionSummary, sessionSets } from '../../db/queries';
import { startSession, finishSession, reopenSession, setSessionGym, setSessionNote, updateSettings } from '../../db/actions';
import { fmtDuration } from '../../domain/dates';
import { fmtKg, uid } from '../../domain/parse';
import { nowTick } from '../../ui/common';
import { useBox } from '../../ui/signals';
import { openSheet, closeSheet } from '../../ui/sheet';
import { showToast } from '../../ui/toast';

const PR_LABEL = { weight: 'ağırlık rekoru', reps: 'aynı kiloda tekrar rekoru', e1rm: 'tahmini 1RM rekoru' };

export const fmtVolume = (v: number) => Math.round(v).toLocaleString('tr-TR') + ' kg';

export function WorkoutBar({ date }: { date: string }) {
  const s = useStore();
  useBox(nowTick);
  const ses = sessionFor(s, date);
  const gyms = s.settings.app.gyms;
  const gymId = ses?.gymId ?? s.settings.app.currentGymId;
  const gym = gyms.find(g => g.id === gymId);
  const running = !!ses?.startedAt && !ses.finishedAt;
  const done = ses ? sessionSets(s, ses.id).filter(x => x.done && x.kind !== 'warmup').length : 0;
  return (
    <div class="wo-bar">
      <button class="gym-chip" onClick={() => openGymPicker(date)} aria-label={`Salon: ${gym?.name || 'seçilmedi'}. Değiştir`}>
        📍 {gym?.name || 'Salon seç'} ▾
      </button>
      <div class="wo-state">
        {!ses?.startedAt && <button class="wo-btn start" onClick={() => { startSession(date); showToast('Antrenman başladı · ekran açık kalacak'); }}>▶ Başlat</button>}
        {running && <>
          <span class="wo-time" aria-label="Geçen süre">⏱ {fmtDuration(Date.now() - ses!.startedAt!)}</span>
          <button class="wo-btn finish" onClick={() => { finishSession(date); openSummary(date); }}>■ Bitir</button>
        </>}
        {ses?.finishedAt && <>
          <span class="wo-time">✓ {ses.startedAt ? fmtDuration(ses.finishedAt - ses.startedAt) : ''} · {done} set</span>
          <button class="wo-btn" onClick={() => openSummary(date)}>Özet</button>
        </>}
      </div>
    </div>
  );
}

export function openSummary(date: string) {
  openSheet({
    title: 'Antrenman özeti',
    render: () => {
      const s = useStore();
      const sum = sessionSummary(s, date);
      const ses = sessionFor(s, date);
      if (!sum || !ses) return <div class="edit-row-time">Bu gün için kayıt yok.</div>;
      return <>
        <div class="sum-grid">
          <div class="sum-box"><div class="sum-val">{sum.durationMs != null ? fmtDuration(sum.durationMs) : '—'}</div><div class="sum-lbl">süre</div></div>
          <div class="sum-box"><div class="sum-val">{sum.sets}</div><div class="sum-lbl">set</div></div>
          <div class="sum-box"><div class="sum-val">{fmtVolume(sum.volume)}</div><div class="sum-lbl">hacim</div></div>
        </div>
        <div class="f-label" style={{ marginTop: '16px' }}>YENİ REKORLAR</div>
        {sum.prs.length ? sum.prs.map(p => (
          <div key={p.exerciseId} class="pr-row">
            <div class="pr-name">🏆 {p.name}</div>
            {p.prs.map((r, i) => (
              <div key={i} class="pr-detail">{fmtKg(r.kg)} kg × {r.reps} · {PR_LABEL[r.kind]}
                {r.prev != null && <span class="pr-prev"> (önceki {r.kind === 'reps' ? `${r.prev} tekrar` : `${fmtKg(r.prev)} kg`})</span>}
              </div>
            ))}
          </div>
        )) : <div class="edit-row-time">Bu antrenmanda rekor yok. Tutarlılık da ilerlemedir.</div>}
        <label class="f-label" for="ses-note" style={{ marginTop: '16px' }}>Antrenman notu</label>
        <textarea class="f-input f-textarea" id="ses-note" defaultValue={ses.note || ''} placeholder="Enerji, uyku, ağrı, makine ayarı..." />
        {ses.finishedAt && <button class="big-btn secondary" style={{ marginTop: '12px' }} onClick={() => { reopenSession(date); closeSheet(); showToast('Antrenmana devam'); }}>Antrenmana devam et</button>}
      </>;
    },
    onSave: () => {
      const v = (document.getElementById('ses-note') as HTMLTextAreaElement | null)?.value.trim() ?? '';
      setSessionNote(date, v);
      showToast('✓ Kaydedildi');
    },
  });
}

function openGymPicker(date: string) {
  openSheet({
    title: 'Salon',
    render: () => {
      const s = useStore();
      const ses = sessionFor(s, date);
      const cur = ses?.gymId ?? s.settings.app.currentGymId;
      return <>
        <div class="edit-row-time" style={{ marginBottom: '10px' }}>Makineler salona göre farklı yük verebilir. "Geçen sefer" ve öneri önce aynı salondan gelir.</div>
        {s.settings.app.gyms.map(g => (
          <button key={g.id} class="edit-row" style={{ marginBottom: '6px', minHeight: '56px', ...(g.id === cur ? { borderColor: 'var(--pull)' } : {}) }}
            onClick={() => { setSessionGym(date, g.id); closeSheet(); showToast(`📍 ${g.name}`); }}>
            <div style={{ flex: 1 }}><div class="edit-row-title">{g.name}</div></div>
            {g.id === cur && <div style={{ color: 'var(--pull)', fontSize: '18px', fontWeight: 700 }}>✓</div>}
          </button>
        ))}
        <label class="f-label" for="gym-new" style={{ marginTop: '14px' }}>Yeni salon</label>
        <div class="f-row">
          <input class="f-input" id="gym-new" placeholder="Salon adı" />
          <button class="wo-btn" style={{ flexShrink: 0 }} onClick={() => {
            const inp = document.getElementById('gym-new') as HTMLInputElement;
            const name = inp.value.trim();
            if (!name) return;
            updateSettings({ gyms: [...s.settings.app.gyms, { id: uid('gym_'), name }] });
            inp.value = '';
          }}>Ekle</button>
        </div>
      </>;
    },
  });
}

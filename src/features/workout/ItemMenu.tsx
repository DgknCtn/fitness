import { useStore } from '../../db/store';
import { sessionFor, itemExercise, dayItems } from '../../db/queries';
import { swapExercise, moveInSession, resetSessionPlan, setExerciseNote, updateItem, restSecFor } from '../../db/actions';
import { fmtSec } from '../../domain/dates';
import { today } from '../../ui/common';
import { openSheet, closeSheet } from '../../ui/sheet';
import { showToast } from '../../ui/toast';
import type { TemplateItem } from '../../domain/types';

/** Hareket seçenekleri: makine doluysa değiştir, sırayı değiştir, not, dinlenme */
export function openItemMenu(date: string, item: TemplateItem) {
  openSheet({
    title: 'Hareket seçenekleri',
    render: () => {
      const s = useStore();
      const ex = itemExercise(s, item);
      const ses = sessionFor(s, date);
      const items = dayItems(s, date, today.get());
      const i = items.findIndex(x => x.id === item.id);
      const names = Object.values(s.exercises).filter(e => e.id !== ex.id).map(e => e.name).sort((a, b) => a.localeCompare(b, 'tr'));
      const rest = restSecFor(item);
      return <>
        <div class="edit-row-title" style={{ marginBottom: '12px' }}>{ex.name}</div>

        <div class="f-label">BU ANTRENMANDA</div>
        <div class="f-row" style={{ marginBottom: '8px' }}>
          <button class="big-btn secondary" style={{ margin: 0 }} disabled={i <= 0} onClick={() => moveInSession(date, item, -1)}>▲ Öne al</button>
          <button class="big-btn secondary" style={{ margin: 0 }} disabled={i < 0 || i >= items.length - 1} onClick={() => moveInSession(date, item, 1)}>▼ Sona al</button>
        </div>
        <label class="f-label" for="swap-name">Makine dolu: yerine yap</label>
        <div class="f-row">
          <input class="f-input" id="swap-name" list="swap-list" placeholder="Hareket adı" />
          <datalist id="swap-list">{names.map(n => <option key={n} value={n} />)}</datalist>
          <button class="wo-btn" style={{ flexShrink: 0 }} onClick={() => {
            const v = (document.getElementById('swap-name') as HTMLInputElement).value.trim();
            if (!v) { showToast('Hareket adı gir'); return; }
            swapExercise(date, item, v);
            closeSheet();
            showToast(`Bu antrenman için: ${v}`);
          }}>Değiştir</button>
        </div>
        {ses?.custom && <button class="add-btn" onClick={() => { resetSessionPlan(date); closeSheet(); showToast('Programdaki sıraya dönüldü'); }}>↺ Programa dön</button>}

        <div class="f-label" style={{ marginTop: '18px' }}>DİNLENME SÜRESİ (bu hareket)</div>
        <div class="stepper">
          <button onClick={() => updateItem(date, item.id, { restSec: Math.max(15, rest - 15) })} aria-label="15 saniye azalt">−</button>
          <span>{fmtSec(rest)}</span>
          <button onClick={() => updateItem(date, item.id, { restSec: Math.min(600, rest + 15) })} aria-label="15 saniye artır">+</button>
        </div>

        <label class="f-label" for="ex-memo" style={{ marginTop: '18px' }}>Hareket notu (her antrenmanda görünür)</label>
        <textarea class="f-input f-textarea" id="ex-memo" defaultValue={ex.note || ''} placeholder="Koltuk 4. kademe, tutuş geniş..." />
      </>;
    },
    saveLabel: 'Notu kaydet',
    onSave: () => {
      const v = (document.getElementById('ex-memo') as HTMLTextAreaElement).value.trim();
      setExerciseNote(item.exerciseId, v);
      showToast('✓ Not kaydedildi');
    },
  });
}

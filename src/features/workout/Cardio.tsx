import { useState } from 'preact/hooks';
import { useStore } from '../../db/store';
import { saveCardio, deleteCardio } from '../../db/actions';
import { numIn, uid, fmtKg } from '../../domain/parse';
import { openSheet } from '../../ui/sheet';
import { showToast } from '../../ui/toast';
import { Icon, type IconName } from '../../ui/icons';

export const CARDIO_TYPES: { id: string; label: string; icon: IconName }[] = [
  { id: 'bike_home', label: 'Ev bisikleti', icon: 'bike' }, { id: 'treadmill', label: 'Koşu bandı', icon: 'run' },
  { id: 'walk', label: 'Yürüyüş', icon: 'walk' }, { id: 'elliptical', label: 'Eliptik', icon: 'elliptical' },
  { id: 'stairs', label: 'Merdiven', icon: 'stairs' }, { id: 'swim', label: 'Yüzme', icon: 'swim' }, { id: 'other', label: 'Diğer', icon: 'dot' },
];
export const cardioLabel = (t: string) => CARDIO_TYPES.find(c => c.id === t)?.label || t;
const cardioIcon = (t: string): IconName => CARDIO_TYPES.find(c => c.id === t)?.icon || 'dot';

export function CardioSection({ date }: { date: string }) {
  const s = useStore();
  const list = Object.values(s.cardio).filter(c => c.date === date);
  return (
    <div class="cardio">
      <div class="cardio-title">CARDIO</div>
      {list.map(c => (
        <div key={c.id} class="cardio-row">
          <div class="cardio-main">
            <div class="cardio-name"><Icon name={cardioIcon(c.type)} size={16} /> {cardioLabel(c.type)}</div>
            <div class="cardio-meta">{c.minutes} dk{c.distanceKm != null ? ` · ${fmtKg(c.distanceKm)} km` : ''}{c.avgHr != null ? ` · ${c.avgHr} nabız` : ''}</div>
          </div>
          <button class="icon-btn del" aria-label="Cardio kaydını sil" onClick={() => {
            const undo = deleteCardio(c.id);
            showToast('Cardio silindi', () => { undo(); showToast('Geri alındı'); });
          }}>×</button>
        </div>
      ))}
      <div class="cardio-actions">
        <button class="cardio-quick" onClick={() => {
          saveCardio({ id: uid('c_'), date, type: 'bike_home', minutes: 20 });
          showToast('✓ Ev bisikleti 20 dk');
        }}><span class="with-icon"><Icon name="bike" size={18} /> Ev bisikleti · 20 dk</span></button>
        <button class="set-add m-0" onClick={() => openCardioSheet(date)}>+ Cardio</button>
      </div>
    </div>
  );
}

function CardioForm() {
  const [type, setType] = useState('bike_home');
  return <>
    <div class="f-label">TÜR</div>
    <div class="chips" id="cardio-type" data-type={type}>
      {CARDIO_TYPES.map(c => (
        <button key={c.id} class={`chip${type === c.id ? ' active' : ''}`} aria-pressed={type === c.id} onClick={() => setType(c.id)}><span class="with-icon"><Icon name={c.icon} size={16} /> {c.label}</span></button>
      ))}
    </div>
    <div class="f-row">
      <div class="flex-1"><label class="f-label" for="c-min">Dakika</label>
        <input class="f-input mono" id="c-min" inputMode="numeric" defaultValue="20" /></div>
      <div class="flex-1"><label class="f-label" for="c-km">Mesafe (km)</label>
        <input class="f-input mono" id="c-km" inputMode="decimal" placeholder="isteğe bağlı" /></div>
    </div>
    <label class="f-label" for="c-hr">Ortalama nabız</label>
    <input class="f-input mono" id="c-hr" inputMode="numeric" placeholder="isteğe bağlı" />
  </>;
}

function openCardioSheet(date: string) {
  openSheet({
    title: 'Cardio ekle',
    render: () => <CardioForm />,
    onSave: () => {
      const g = (id: string) => (document.getElementById(id) as HTMLInputElement);
      const type = document.getElementById('cardio-type')!.dataset.type || 'other';
      const min = numIn(g('c-min').value, 1, 600, true);
      const km = numIn(g('c-km').value, 0, 300);
      const hr = numIn(g('c-hr').value, 30, 230, true);
      g('c-min').classList.toggle('invalid', min === '' || min === null);
      g('c-km').classList.toggle('invalid', km === null);
      g('c-hr').classList.toggle('invalid', hr === null);
      if (min === '' || min === null || km === null || hr === null) { showToast('Değerleri kontrol et'); return false; }
      saveCardio({ id: uid('c_'), date, type, minutes: min, ...(km !== '' ? { distanceKm: km } : {}), ...(hr !== '' ? { avgHr: hr } : {}) });
      showToast('✓ Cardio kaydedildi');
    },
  });
}

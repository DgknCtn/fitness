import { useState } from 'preact/hooks';
import { box, useBox } from '../../ui/signals';
import { useStore } from '../../db/store';
import { itemExercise, typesOf } from '../../db/queries';
import {
  setDefaultType, saveTemplateItem, deleteTemplateItem, moveTemplateItem, saveScheduleItem, deleteScheduleItem,
  saveMeal, deleteMeal, saveMacros, createMorningTemplate, setSlotDay } from '../../db/actions';
import { DAYS_LONG, DAYS_TR, timeToMins } from '../../domain/dates';
import { parseReps, fmtReps, uid, upperTR, normName, numIn } from '../../domain/parse';
import { EQUIPMENT, MUSCLES } from '../../domain/exercise-meta';
import { Icon } from '../../ui/icons';
import { cvar } from '../../ui/palette';
import type { ItemForm as ItemFormT } from '../../db/actions';
import { WORKOUT_TYPE_META, TYPE_KEYS, type TypeKey, type DayKind, type SchedKind, type Pill } from '../../domain/types';
import { hex } from '../../ui/common';
import { openSheet, closeSheet } from '../../ui/sheet';
import { showToast } from '../../ui/toast';
import { TypeList } from '../home/Home';

type EditTab = 'program' | 'schedule' | 'beslenme';
const editTab = box<EditTab>('program');
const schedTab = box<SchedKind>('train');
const mealTab = box<DayKind>('train');
export const workoutType = box<TypeKey>('push');

const DOW_ORDER = [1, 2, 3, 4, 5, 6, 0];
export const PILL_TYPES = [
  { c: 'supp', label: 'Supplement' }, { c: 'food', label: 'Yemek' }, { c: 'train', label: 'Antrenman' },
  { c: 'cardio', label: 'Cardio' }, { c: 'swim', label: 'Yüzme' }, { c: 'drug', label: 'İlaç' }, { c: 'inj', label: 'Enjeksiyon' },
];

const val = (id: string) => (document.getElementById(id) as HTMLInputElement | null)?.value ?? '';

export function EditPage() {
  const tab = useBox(editTab);
  return (
    <div class="page active" id="page-edit">
      <div class="header"><div class="header-left"><h1>DÜZENLE</h1><div class="date-str">PROGRAM AYARLARI</div></div></div>
      <div class="edit-tabs" role="tablist">
        {([['program', 'PROGRAM'], ['schedule', 'ZAMANLAMA'], ['beslenme', 'BESLENME']] as const).map(([k, l]) => (
          <button key={k} role="tab" aria-selected={tab === k} class={`edit-tab${tab === k ? ' active' : ''}`} onClick={() => editTab.set(k)}>{l}</button>
        ))}
      </div>
      {tab === 'program' && <ProgramPanel />}
      {tab === 'schedule' && <SchedulePanel />}
      {tab === 'beslenme' && <MealPanel />}
    </div>
  );
}

// ── Program ──
function ProgramPanel() {
  const s = useStore();
  const wt = useBox(workoutType);
  const meta = WORKOUT_TYPE_META[wt];
  const items = s.templates[wt]?.items || [];
  return (
    <div class="edit-panel active" id="epanel-program">
      <div class="edit-section">
        <div class="edit-section-title">HAFTALIK PLAN · varsayılan gün tipleri</div>
        <div id="day-config-list">
          {DOW_ORDER.map(dow => {
            const m = WORKOUT_TYPE_META[s.settings.app.days[dow] || 'rest'], c = hex(m.color);
            return (
              <button key={dow} class="day-config-row w-full" onClick={() => openDefaultTypePicker(dow)}>
                <div class="day-config-name">{DAYS_LONG[dow]}</div>
                <span class="badge tint-badge badge-md" style={cvar({ c })}>{m.name} <Icon name="chevDown" size={13} /></span>
              </button>
            );
          })}
        </div>
      </div>
      <div class="edit-section">
        <div class="edit-section-title" id="workout-edit-title">{upperTR(meta.name)} EGZERSİZLERİ · düzenlemek için dokun</div>
        <div class="chips" id="workout-day-tabs">
          {TYPE_KEYS.filter(k => WORKOUT_TYPE_META[k].isTraining).map(k => {
            const c = hex(WORKOUT_TYPE_META[k].color), act = k === wt;
            return <button key={k} class={`chip tinted${act ? ' active' : ''}`} aria-pressed={act} style={cvar({ c })} onClick={() => workoutType.set(k)}>{WORKOUT_TYPE_META[k].name}</button>;
          })}
        </div>
        <div class="edit-list" id="workout-exercise-list">
          {!items.length && <div class="empty-row">Henüz egzersiz yok. Aşağıdan ekle.</div>}
          {items.map((it, i) => {
            const ex = itemExercise(s, it);
            return (
              <div key={it.id} class="edit-row split">
                <button class="edit-row-main" onClick={() => openItemSheet(wt, i)} aria-label={`${ex.name} düzenle`}>
                  <div class="edit-row-title">{ex.name}</div>
                  <div class="edit-row-time">{it.sets} × {fmtReps(it.repMin, it.repMax)}{it.targetRir ? ` · ${it.targetRir}` : ''}{it.note ? ` · ${it.note}` : ''}</div>
                </button>
                <div class="edit-row-actions">
                  <button class="icon-btn" disabled={i === 0} onClick={() => moveTemplateItem(wt, i, -1)} aria-label={`${ex.name} yukarı`}><Icon name="chevLeft" class="rot90" /></button>
                  <button class="icon-btn" disabled={i === items.length - 1} onClick={() => moveTemplateItem(wt, i, 1)} aria-label={`${ex.name} aşağı`}><Icon name="chevDown" /></button>
                </div>
              </div>
            );
          })}
        </div>
        <button class="add-btn" onClick={() => openItemSheet(wt, -1)}>+ Egzersiz Ekle</button>
      </div>
    </div>
  );
}

function openDefaultTypePicker(dow: number) {
  openSheet({
    title: `${DAYS_LONG[dow]} — varsayılan tip`,
    render: () => {
      const s = useStore();
      return <>
        <div class="edit-row-time mb-3">Her hafta bu gün otomatik olarak bu tip gelir. Tek bir günü değiştirmek için Bugün ekranındaki rozete dokun.</div>
        <TypeList current={s.settings.app.days[dow] || 'rest'} onPick={k => {
          setDefaultType(dow, k); closeSheet(); showToast(`✓ ${DAYS_LONG[dow]}: ${WORKOUT_TYPE_META[k].name}`);
        }} />
      </>;
    },
  });
}

function ItemForm({ tk, idx }: { tk: TypeKey; idx: number }) {
  const s = useStore();
  const it = idx >= 0 ? s.templates[tk].items[idx] : null;
  const ex = it ? itemExercise(s, it) : null;
  const [name, setName] = useState(ex?.name || '');
  // Aynı hareketi kullanan diğer günler (H6)
  const others = it ? typesOf(s, it.exerciseId).filter(t => t !== tk) : [];
  const renamed = !!ex && normName(name) !== normName(ex.name);
  const nextItem = idx >= 0 ? s.templates[tk].items[idx + 1] : null;
  return <>
    <label class="f-label" for="ex-name">Egzersiz Adı</label>
    <input class="f-input" id="ex-name" value={name} onInput={e => setName((e.currentTarget as HTMLInputElement).value)} placeholder="Bench Press, Squat..." />
    {others.length > 0 && (
      <label class={`f-check${renamed ? '' : ' hidden'}`} id="ex-rename-wrap">
        <input type="checkbox" id="ex-rename-all" defaultChecked />
        <span>Diğer günlerde de değiştir <span class="f-check-sub">({others.map(o => WORKOUT_TYPE_META[o].name).join(', ')}) · ortak geçmiş korunur</span></span>
      </label>
    )}
    <div class="f-row">
      <div class="flex-1"><label class="f-label" for="ex-sets">Set</label>
        <input class="f-input mono" id="ex-sets" type="text" inputMode="numeric" defaultValue={String(it?.sets ?? 3)} /></div>
      <div class="flex-1"><label class="f-label" for="ex-reps">Tekrar</label>
        <input class="f-input mono" id="ex-reps" defaultValue={it ? fmtReps(it.repMin, it.repMax) : '8-12'} placeholder="8-12" /></div>
    </div>
    <label class="f-label" for="ex-warm">Yoğunluk (RIR / Failure)</label>
    <input class="f-input mono" id="ex-warm" defaultValue={it?.targetRir || ''} placeholder="Rir1, Failure, Rir1-2..." />
    <label class="f-label" for="ex-note">Not</label>
    <input class="f-input" id="ex-note" defaultValue={it?.note || ''} placeholder="Program notu..." />
    {nextItem && (
      <label class="f-check">
        <input type="checkbox" id="ex-superset" defaultChecked={!!it?.supersetGroup && nextItem.supersetGroup === it.supersetGroup} />
        <span>Sonraki hareketle süperset <span class="f-check-sub">({itemExercise(s, nextItem).name}) · sayaç ikincisinden sonra başlar</span></span>
      </label>
    )}
    <div class="f-row">
      <div class="flex-1"><label class="f-label" for="ex-rest">Dinlenme (sn)</label>
        <input class="f-input mono" id="ex-rest" inputMode="numeric" defaultValue={it?.restSec ? String(it.restSec) : ''} placeholder={String(s.settings.app.restSec)} /></div>
      <div class="flex-1"><label class="f-label" for="ex-inc">Artış adımı (kg)</label>
        <input class="f-input mono" id="ex-inc" inputMode="decimal" defaultValue={ex ? String(ex.increment) : ''} placeholder="2.5" /></div>
    </div>
    <div class="f-row">
      <div class="flex-1"><label class="f-label" for="ex-equip">Ekipman</label>
        <select class="f-input" id="ex-equip" defaultValue={ex?.equipment || ''}>
          <option value="">Otomatik</option>
          {Object.entries(EQUIPMENT).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
        </select></div>
      <div class="flex-1"><label class="f-label" for="ex-muscle">Kas grubu</label>
        <select class="f-input" id="ex-muscle" defaultValue={ex?.muscle || ''}>
          <option value="">Otomatik</option>
          {Object.entries(MUSCLES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
        </select></div>
    </div>
    {it && <button class="big-btn danger danger-gap" onClick={() => {
      closeSheet();
      const undo = deleteTemplateItem(tk, idx);
      showToast('Egzersiz silindi', () => { undo(); showToast('Geri alındı'); });
    }}>Egzersizi sil</button>}
  </>;
}

export function openItemSheet(tk: TypeKey, idx: number) {
  openSheet({
    title: idx === -1 ? 'Egzersiz Ekle' : 'Egzersiz Düzenle',
    render: () => <ItemForm tk={tk} idx={idx} />,
    onSave: () => {
      const name = val('ex-name').trim();
      if (!name) { showToast('Egzersiz adı gerekli'); return false; }
      const r = parseReps(val('ex-reps') || '8-12');
      const all = document.getElementById('ex-rename-all') as HTMLInputElement | null;
      saveTemplateItem(tk, idx, {
        name, sets: parseInt(val('ex-sets')) || 3, repMin: r.min, repMax: r.max,
        targetRir: val('ex-warm').trim() || undefined, note: val('ex-note').trim() || undefined,
        renameAll: all ? all.checked : true,
        restSec: (() => { const n = numIn(val('ex-rest'), 15, 600, true); return typeof n === 'number' ? n : undefined; })(),
        increment: (() => { const n = numIn(val('ex-inc'), 0, 50); return typeof n === 'number' ? n : undefined; })(),
        equipment: (val('ex-equip') || undefined) as ItemFormT['equipment'],
        muscle: val('ex-muscle') || undefined,
        supersetWithNext: (document.getElementById('ex-superset') as HTMLInputElement | null)?.checked,
      });
      showToast('✓ Kaydedildi');
    },
  });
}

// ── Zamanlama ──
function SchedulePanel() {
  const s = useStore();
  const kind = useBox(schedTab);
  const items = Object.values(s.schedule).filter(i => i.dayKind === kind).sort((a, b) => timeToMins(a.time) - timeToMins(b.time));
  return (
    <div class="edit-panel active" id="epanel-schedule">
      <div class="edit-section">
        <KindTabs value={kind} onChange={k => schedTab.set(k)} idPrefix="sched"
          kinds={['train', 'train_am', 'rest']} labels={['Akşam antr.', 'Sabah antr.', 'Dinlenme']} />
        {kind === 'train_am' && <MorningDays />}
        {kind === 'train_am' && !items.length && (
          <div class="empty-row">
            Sabah antrenmanı için ayrı zaman şablonu yok.<br />
            <button class="add-btn mt-3" id="make-morning" onClick={() => { const n = createMorningTemplate(); showToast(`Sabah şablonu oluşturuldu (${n} öğe)`); }}>
              Akşam şablonundan oluştur (antrenman 07:00)
            </button>
          </div>
        )}
        <div class="edit-list" id="schedule-edit-list">
          {items.map(item => (
            <button key={item.id} class="edit-row" onClick={() => openScheduleSheet(kind, item.id)}>
              <div class="edit-row-main">
                <div class="edit-row-time">{item.time}</div>
                <div class="edit-row-title">{item.title}</div>
                <div class="edit-row-pills">{item.pills.map(p => <span key={p.id} class={`pill pill-${p.c}`}>{p.t}</span>)}</div>
              </div>
              <Icon name="chevRight" class="chev" />
            </button>
          ))}
        </div>
        <button class="add-btn" onClick={() => openScheduleSheet(kind, null)}>+ Öğe Ekle</button>
      </div>
    </div>
  );
}

/** Hangi günler sabah antrenmanı */
function MorningDays() {
  const s = useStore();
  const slots = s.settings.app.slotDays || {};
  return (
    <div class="slot-days" role="group" aria-label="Sabah antrenmanı yapılan günler">
      <div class="f-label">SABAH ANTRENMANI OLAN GÜNLER</div>
      <div class="chips">
        {[1, 2, 3, 4, 5, 6, 0].map(d => {
          const on = slots[d] === 'am';
          return <button key={d} class={`chip${on ? ' active' : ''}`} aria-pressed={on} onClick={() => setSlotDay(d, on ? 'pm' : 'am')}>{DAYS_TR[d]}</button>;
        })}
      </div>
      <div class="edit-row-time mb-3">Tek bir günü değiştirmek için Bugün › Günlük'teki Sabah/Akşam seçimini kullan.</div>
    </div>
  );
}

function KindTabs<K extends string>({ value, onChange, idPrefix, labels, kinds }: { value: K; onChange: (k: K) => void; idPrefix: string; labels: string[]; kinds: K[] }) {
  return (
    <div class="tab-row" role="tablist">
      {kinds.map((k, i) => (
        <button key={k} role="tab" aria-selected={value === k} class={`edit-tab${value === k ? ' active' : ''}`} id={`${idPrefix}-tab-${k}`} onClick={() => onChange(k)}>{labels[i]}</button>
      ))}
    </div>
  );
}

function PillsEditor({ initial }: { initial: Pill[] }) {
  const [rows, setRows] = useState(initial.map(p => ({ ...p })));
  return <>
    <div class="pills-editor" id="pills-editor">
      {rows.map(p => (
        <div key={p.id} class="pill-editor-row" data-pid={p.id}>
          <select class="pill-type-sel" defaultValue={p.c} aria-label="Etiket türü">
            {PILL_TYPES.map(pt => <option key={pt.c} value={pt.c}>{pt.label}</option>)}
          </select>
          <input class="pill-text-inp" defaultValue={p.t} placeholder="Supplement adı..." aria-label="Etiket" />
          <button class="pill-del-btn" aria-label="Etiketi sil" onClick={() => setRows(rows.filter(r => r.id !== p.id))}>×</button>
        </div>
      ))}
    </div>
    <button class="add-btn mt-2" onClick={() => setRows([...rows, { id: 'p' + uid(), t: '', c: 'supp' }])}>+ Etiket Ekle</button>
  </>;
}

function openScheduleSheet(kind: SchedKind, id: string | null) {
  openSheet({
    title: id ? 'Öğeyi Düzenle' : 'Öğe Ekle',
    render: () => {
      const s = useStore();
      const item = (id && s.schedule[id]) || { time: '12:00', title: '', pills: [] };
      return <>
        <label class="f-label" for="si-time">Saat</label>
        <input class="f-input mono" id="si-time" type="time" defaultValue={item.time} />
        <label class="f-label" for="si-title">Başlık</label>
        <input class="f-input" id="si-title" defaultValue={item.title} placeholder="Öğle, Pre-Workout..." />
        <label class="f-label">Etiketler (Pill)</label>
        <PillsEditor initial={item.pills} />
        {id && <button class="big-btn danger danger-gap" onClick={() => {
          closeSheet();
          const undo = deleteScheduleItem(id);
          showToast('Öğe silindi', () => { undo(); showToast('Geri alındı'); });
        }}>Öğeyi sil</button>}
      </>;
    },
    onSave: () => {
      const title = val('si-title').trim();
      if (!title) { showToast('Başlık gerekli'); return false; }
      const pills: Pill[] = [];
      document.querySelectorAll<HTMLElement>('#pills-editor .pill-editor-row').forEach(row => {
        const t = row.querySelector<HTMLInputElement>('.pill-text-inp')!.value.trim();
        const c = row.querySelector<HTMLSelectElement>('.pill-type-sel')!.value;
        if (t) pills.push({ id: row.dataset.pid || 'p' + uid(), t, c });
      });
      saveScheduleItem({ id: id || uid(), dayKind: kind, time: val('si-time') || '12:00', title, pills });
      showToast('✓ Kaydedildi');
    },
  });
}

// ── Beslenme ──
function MealPanel() {
  const s = useStore();
  const kind = useBox(mealTab);
  const meals = Object.values(s.meals).filter(m => m.dayKind === kind).sort((a, b) => timeToMins(a.time) - timeToMins(b.time));
  const macros = s.settings.app.macros[kind];
  const labels: Record<string, string> = { kcal: 'Kalori', protein: 'Protein', carb: 'Karbonhidrat', fat: 'Yağ' };
  return (
    <div class="edit-panel active" id="epanel-beslenme">
      <div class="edit-section">
        <KindTabs value={kind} onChange={k => mealTab.set(k)} idPrefix="meal" kinds={['train', 'rest'] as DayKind[]} labels={['Antrenman günü', 'Dinlenme günü']} />
        <div class="edit-list" id="meal-edit-list">
          {meals.map(m => (
            <button key={m.id} class="edit-row" onClick={() => openMealSheet(kind, m.id)}>
              <div class="edit-row-main">
                <div class="edit-row-time">{m.time} — {m.macro}</div>
                <div class="edit-row-title">{m.title}</div>
                <div class="edit-row-time multi">{m.body.replace(/\n/g, ' · ')}</div>
              </div>
              <Icon name="chevRight" class="chev" />
            </button>
          ))}
        </div>
        <button class="add-btn" onClick={() => openMealSheet(kind, null)}>+ Öğün Ekle</button>
      </div>
      <div class="edit-section">
        <div class="edit-section-title">MAKRO HEDEFLER</div>
        <div id="macro-edit" key={kind}>
          <div class="f-grid2">
            {(['kcal', 'protein', 'carb', 'fat'] as const).map(k => (
              <div key={k}>
                <label class="f-label" for={`macro-${k}`}>{labels[k]}</label>
                <input class="f-input mono" id={`macro-${k}`} defaultValue={macros[k]} placeholder="~2500" />
              </div>
            ))}
          </div>
          <button class="add-btn mt-2" onClick={() => {
            saveMacros(kind, { kcal: val('macro-kcal').trim(), protein: val('macro-protein').trim(), carb: val('macro-carb').trim(), fat: val('macro-fat').trim() });
            showToast('✓ Makrolar güncellendi');
          }}>Makroları kaydet</button>
        </div>
      </div>
    </div>
  );
}

function openMealSheet(kind: DayKind, id: string | null) {
  openSheet({
    title: id ? 'Öğünü Düzenle' : 'Öğün Ekle',
    render: () => {
      const s = useStore();
      const m = (id && s.meals[id]) || { time: '12:00', title: '', body: '', macro: '' };
      return <>
        <label class="f-label" for="ml-time">Saat</label>
        <input class="f-input mono" id="ml-time" type="time" defaultValue={m.time} />
        <label class="f-label" for="ml-title">Başlık</label>
        <input class="f-input" id="ml-title" defaultValue={m.title} placeholder="Kahvaltı, Öğle..." />
        <label class="f-label" for="ml-body">İçerik</label>
        <textarea class="f-input f-textarea" id="ml-body" defaultValue={m.body} placeholder="Her satıra bir item..." />
        <label class="f-label" for="ml-macro">Makro Özeti</label>
        <input class="f-input mono" id="ml-macro" defaultValue={m.macro} placeholder="~500 kcal | P:40g" />
        {id && <button class="big-btn danger danger-gap" onClick={() => {
          closeSheet();
          const undo = deleteMeal(id);
          showToast('Öğün silindi', () => { undo(); showToast('Geri alındı'); });
        }}>Öğünü sil</button>}
      </>;
    },
    onSave: () => {
      const title = val('ml-title').trim();
      if (!title) { showToast('Başlık gerekli'); return false; }
      saveMeal({ id: id || uid(), dayKind: kind, time: val('ml-time') || '12:00', title, body: val('ml-body').trim(), macro: val('ml-macro').trim() });
      showToast('✓ Kaydedildi');
    },
  });
}

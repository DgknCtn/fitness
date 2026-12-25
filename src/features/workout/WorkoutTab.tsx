import { useEffect } from 'preact/hooks';
import { useStore, getState, type State } from '../../db/store';
import {
  metaFor, dayItems, setRows, prevFor, itemFinished, itemExercise, sessionFor, suggestionFor,
  supersetHasNext, type ItemSuggestion,
} from '../../db/queries';
import {
  setField, setValue, toggleSet, addSet, removeSet, setMeta, applySuggestion, restSecFor,
} from '../../db/actions';
import { fmtDate } from '../../domain/dates';
import { fmtKg, fmtReps } from '../../domain/parse';
import type { TemplateItem, SetLog } from '../../domain/types';
import { NumInput, today } from '../../ui/common';
import { useBox, box } from '../../ui/signals';
import { showToast } from '../../ui/toast';
import { switchPage } from '../../ui/nav';
import { WorkoutBar } from './WorkoutBar';
import { openItemMenu } from './ItemMenu';
import { CardioSection } from './Cardio';
import { Icon } from '../../ui/icons';

const expanded = box(new Set<string>());
function toggleCard(key: string) {
  const s = new Set(expanded.get());
  if (s.has(key)) s.delete(key); else s.add(key);
  expanded.set(s);
}

export const setText = (x: Pick<SetLog, 'kg' | 'reps'>) => x.reps != null ? `${fmtKg(x.kg) || '–'}×${x.reps}` : `${fmtKg(x.kg)} kg`;

let scrolledFor = '';

export function WorkoutTab({ date }: { date: string }) {
  const s = useStore();
  const t = useBox(today);
  const exp = useBox(expanded);
  const meta = metaFor(s, date);
  const items = meta.isTraining ? dayItems(s, date, t) : [];

  // Uygulama yeniden açılınca kalınan harekete kaydır
  useEffect(() => {
    if (scrolledFor === date) return;
    scrolledFor = date;
    requestAnimationFrame(() => document.querySelector('#day-content .ex-card.current:not(.first)')?.scrollIntoView({ block: 'center' }));
  }, [date]);

  if (!meta.isTraining) {
    return <>
      <div class="workout-section mt-0">
        <div class="workout-group empty-note">
          <Icon name="moon" /> Bu gün dinlenme günü.<br />Antrenman yapacaksan yukarıdaki rozetten gün tipini değiştir.
        </div>
      </div>
      <CardioSection date={date} />
    </>;
  }
  if (!items.length) {
    return <>
      <div class="workout-section mt-0">
        <div class="workout-group empty-note">
          Henüz egzersiz eklenmedi. <button class="link-btn" onClick={() => switchPage('edit')}>Düzenle →</button>
        </div>
      </div>
      <CardioSection date={date} />
    </>;
  }
  let currentFound = false;
  const gymId = sessionFor(s, date)?.gymId ?? s.settings.app.currentGymId;
  const cards = items.map((item, i) => {
    const finished = itemFinished(s, date, item);
    const isCurrent = !finished && !currentFound;
    if (isCurrent) currentFound = true;
    const key = `${date}|${item.id}`;
    const open = !finished || exp.has(key);
    return { item, el: <ExerciseCard key={key} date={date} item={item} items={items} index={i} finished={finished} current={isCurrent}
      open={open} onToggle={() => toggleCard(key)} gymId={gymId} /> };
  });
  // Süperset gruplarını birlikte göster
  const out: preact.JSX.Element[] = [];
  for (let i = 0; i < cards.length; i++) {
    const g = cards[i].item.supersetGroup;
    if (g && cards[i + 1]?.item.supersetGroup === g) {
      const group = [cards[i]];
      while (cards[i + 1]?.item.supersetGroup === g) group.push(cards[++i]);
      out.push(
        <div class="superset" key={'ss' + g}>
          <div class="superset-lbl">SÜPERSET · sırayla yap, dinlenme sonuncudan sonra</div>
          {group.map(c => c.el)}
        </div>,
      );
    } else out.push(cards[i].el);
  }
  return <>
    <WorkoutBar date={date} />
    {out}
    <CardioSection date={date} />
  </>;
}

interface CardProps {
  date: string; item: TemplateItem; items: TemplateItem[]; index: number; finished: boolean; current: boolean; open: boolean;
  onToggle: () => void; gymId?: string;
}

function onCheck(date: string, item: TemplateItem, items: TemplateItem[], j: number) {
  const s0 = getState();
  const wasFinished = itemFinished(s0, date, item);
  // Süpersette sayaç yalnızca son hareketten sonra başlar
  const rest = supersetHasNext(items, item) ? null : restSecFor(item);
  toggleSet(date, item, j, undefined, rest);
  requestAnimationFrame(() => {
    if (!wasFinished && itemFinished(getState(), date, item))
      document.querySelector('#day-content .ex-card.current')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  });
}

function SuggestionLine({ sug, onApply }: { sug: ItemSuggestion; onApply: () => void }) {
  const repsTxt = sug.reps.every(r => r === sug.reps[0]) ? `${sug.reps.length}×${sug.reps[0]}` : sug.reps.join('·');
  return (
    <div class="sug">
      <div class="sug-main">
        <div class="sug-val">Öneri: <b>{fmtKg(sug.kg)} kg × {repsTxt}</b>{sug.stalled && <span class="stalled">TAKILDI</span>}</div>
        <div class="sug-why">{sug.reason}{sug.otherGym ? ` (${sug.gymName})` : ''}{sug.stalled ? ' · 3 antrenmandır gelişme yok' : ''}</div>
      </div>
      <button class="sug-apply" onClick={onApply} aria-label="Öneriyi boş setlere yaz">Uygula</button>
    </div>
  );
}

function ExerciseCard({ date, item, items, index, finished, current, open, onToggle, gymId }: CardProps) {
  const s = useStore();
  const ex = itemExercise(s, item);
  const rows = setRows(s, date, item);
  const prev = prevFor(s, item.exerciseId, date, gymId);
  const prevSets = (prev?.sets || []).filter(x => x.kind !== 'warmup');
  const sug = open && !finished ? suggestionFor(s, item, date, gymId) : null;
  const summary = rows.filter(x => x && x.done && x.kind !== 'warmup').map(x => setText(x!)).join(' · ');
  const activeJ = rows.findIndex(x => !x || !x.done);
  const gymName = prev?.otherGym ? s.settings.app.gyms.find(g => g.id === prev.gymId)?.name : null;
  return (
    <div class={`ex-card${current ? ' current' : ''}${finished && !open ? ' finished' : ''}${index === 0 ? ' first' : ''}`}>
      <div class="ex-card-head">
        <button class="ex-card-toggle" aria-expanded={open} onClick={onToggle}>
        <div class="ex-card-num">{finished ? <Icon name="check" size={14} label="Tamamlandı" /> : index + 1}</div>
        <div class="ex-card-title">
          <div class="ex-card-name">{ex.name}</div>
          <div class="ex-card-target"><b>{item.sets} × {fmtReps(item.repMin, item.repMax)}</b>{item.targetRir ? ` · ${item.targetRir}` : ''}</div>
          {item.note && <div class="ex-card-note">{item.note}</div>}
          {ex.note && <div class="ex-card-exnote"><Icon name="note" size={13} /> {ex.note}</div>}
          {finished && !open && <div class="ex-card-summary">{summary}</div>}
        </div>
        </button>
        <button class="ex-menu-btn" aria-label={`${ex.name} seçenekleri`} onClick={e => { e.stopPropagation(); openItemMenu(date, item); }}><Icon name="more" size={20} /></button>
      </div>
      {open && (
        <div class="ex-card-body">
          <div class="prev-hint">
            {prev ? `Geçen sefer (${fmtDate(prev.date)}${gymName ? `, ${gymName}` : ''}): ${prevSets.map(setText).join(' · ')}` : 'İlk kayıt — kg ve tekrarı gir, ✓ ile seti bitir.'}
          </div>
          {sug && <SuggestionLine sug={sug} onApply={() => { applySuggestion(date, item, sug.kg, sug.reps); showToast('Öneri boş setlere yazıldı'); }} />}
          <div class="set-row set-head" aria-hidden="true"><div class="tc">SET</div><div class="tc">KG</div><div class="tc">TEKRAR</div><div /></div>
          {rows.map((st, j) => {
            const p = prevSets.find(x => x.order === j) || prevSets[prevSets.length - 1];
            return <SetRow key={j} date={date} item={item} items={items} j={j} st={st} p={p} active={j === activeJ && !finished}
              increment={ex.increment} />;
          })}
          <div class="set-add-row">
            <button class="set-add" onClick={() => addSet(date, item)}>+ Set ekle</button>
            <button class="set-add" onClick={() => addSet(date, item, 'warmup')}>+ Isınma</button>
          </div>
        </div>
      )}
    </div>
  );
}

interface RowProps { date: string; item: TemplateItem; items: TemplateItem[]; j: number; st?: SetLog; p?: SetLog; active: boolean; increment: number }

function SetRow({ date, item, items, j, st, p, active, increment }: RowProps) {
  const warm = st?.kind === 'warmup';
  const label = warm ? 'Is' : String(j + 1);
  const kgPh = p?.kg != null ? fmtKg(p.kg) : 'kg';
  const repsPh = p?.reps != null ? String(p.reps) : fmtReps(item.repMin, item.repMax);
  const lbl = j >= item.sets
    ? <button class={`set-del${warm ? ' warm' : ''}`} aria-label={`Set ${j + 1} sil`} onClick={() => {
        const undo = removeSet(date, item, j);
        if (undo) showToast(`Set ${j + 1} silindi`, () => { undo(); showToast('Geri alındı'); });
      }}>{warm ? 'Is×' : '×'}</button>
    : <div class="set-lbl">{label}</div>;
  const kgInput = <NumInput value={fmtKg(st?.kg)} placeholder={kgPh} inputMode="decimal" enterKeyHint="next"
    label={`Set ${j + 1} kg`} onInput={v => setField(date, item, j, 'kg', v)} />;
  const repsInput = <NumInput value={st?.reps != null ? String(st.reps) : ''} placeholder={repsPh}
    inputMode="numeric" enterKeyHint="done" label={`Set ${j + 1} tekrar`} onInput={v => setField(date, item, j, 'reps', v)} />;
  const check = <button class={`set-check${active ? ' big' : ''}`} aria-label={`Set ${j + 1} tamam`} aria-pressed={!!st?.done}
    onClick={() => onCheck(date, item, items, j)}>{active ? <span class="with-icon"><Icon name="check" size={20} /> Tamam</span> : <Icon name="check" size={20} />}</button>;

  if (!active) {
    return (
      <div class={`set-row${st?.done ? ' done' : ''}${warm ? ' warm' : ''}`}>
        {lbl}{kgInput}{repsInput}{check}
        {st?.done && st.rir != null && <div class="set-rir-tag">RIR {st.rir}</div>}
      </div>
    );
  }
  // Etkin set: tek elle hızlı giriş
  const step = (field: 'kg' | 'reps', dir: 1 | -1) => {
    const cur = field === 'kg' ? (st?.kg ?? p?.kg ?? 0) : (st?.reps ?? p?.reps ?? item.repMin);
    const d = field === 'kg' ? (increment || 2.5) : 1;
    setValue(date, item, j, field, Math.max(0, cur + dir * d));
    navigator.vibrate?.(8);
  };
  const inc = increment || 2.5;
  return (
    <div class={`set-row active${warm ? ' warm' : ''}`}>
      <div class="sa-fields">
        <div class="step-field">
          <button class="step-btn" aria-label={`kg −${inc}`} onClick={() => step('kg', -1)}><Icon name="minus" size={20} /></button>
          {kgInput}
          <button class="step-btn" aria-label={`kg +${inc}`} onClick={() => step('kg', 1)}><Icon name="plus" size={20} /></button>
        </div>
        <div class="step-field">
          <button class="step-btn" aria-label="tekrar −1" onClick={() => step('reps', -1)}><Icon name="minus" size={20} /></button>
          {repsInput}
          <button class="step-btn" aria-label="tekrar +1" onClick={() => step('reps', 1)}><Icon name="plus" size={20} /></button>
        </div>
      </div>
      <div class="sa-actions">
        {lbl}
        <div class="rir-chips" role="group" aria-label="RIR (isteğe bağlı)">
          <span class="rir-lbl">RIR</span>
          {[0, 1, 2, 3].map(r => (
            <button key={r} class={`rir-chip${st?.rir === r ? ' on' : ''}`} aria-pressed={st?.rir === r}
              onClick={() => setMeta(date, item, j, { rir: st?.rir === r ? null : r })}>{r}</button>
          ))}
        </div>
        {check}
      </div>
    </div>
  );
}

export type { State };

import { useStore } from '../../db/store';
import {
  metaFor, dayItems, setRows, prevFor, itemFinished, itemExercise, sessionFor,
} from '../../db/queries';
import { setField, toggleSet, addSet, removeSet } from '../../db/actions';
import { fmtDate } from '../../domain/dates';
import { fmtKg, fmtReps } from '../../domain/parse';
import type { TemplateItem, SetLog } from '../../domain/types';
import { NumInput, today } from '../../ui/common';
import { useBox, box } from '../../ui/signals';
import { showToast } from '../../ui/toast';
import { switchPage } from '../../ui/nav';

const expanded = box(new Set<string>());
function toggleCard(key: string) {
  const s = new Set(expanded.get());
  if (s.has(key)) s.delete(key); else s.add(key);
  expanded.set(s);
}

export const setText = (x: Pick<SetLog, 'kg' | 'reps'>) => x.reps != null ? `${fmtKg(x.kg) || '–'}×${x.reps}` : `${fmtKg(x.kg)} kg`;

export function WorkoutTab({ date }: { date: string }) {
  const s = useStore();
  const t = useBox(today);
  const exp = useBox(expanded);
  const meta = metaFor(s, date);
  if (!meta.isTraining) {
    return (
      <div class="workout-section" style={{ marginTop: 0 }}>
        <div class="workout-group" style={{ color: 'var(--muted)', fontSize: '14px', padding: '20px 16px', lineHeight: 1.6 }}>
          Bu gün dinlenme günü 😴<br />Antrenman yapacaksan yukarıdaki rozetten gün tipini değiştir.
        </div>
      </div>
    );
  }
  const items = dayItems(s, date, t);
  if (!items.length) {
    return (
      <div class="workout-section" style={{ marginTop: 0 }}>
        <div class="workout-group" style={{ color: 'var(--muted)', fontSize: '14px', padding: '20px 16px' }}>
          Henüz egzersiz eklenmedi. <button class="link-btn" onClick={() => switchPage('edit')}>Düzenle →</button>
        </div>
      </div>
    );
  }
  let currentFound = false;
  const gymId = sessionFor(s, date)?.gymId;
  return (
    <>
      {items.map((item, i) => {
        const finished = itemFinished(s, date, item);
        const isCurrent = !finished && !currentFound;
        if (isCurrent) currentFound = true;
        const key = `${date}|${item.id}`;
        const open = !finished || exp.has(key);
        return <ExerciseCard key={key} date={date} item={item} index={i} finished={finished} current={isCurrent}
          open={open} onToggle={() => toggleCard(key)} gymId={gymId} />;
      })}
    </>
  );
}

interface CardProps {
  date: string; item: TemplateItem; index: number; finished: boolean; current: boolean; open: boolean;
  onToggle: () => void; gymId?: string;
}

function ExerciseCard({ date, item, index, finished, current, open, onToggle, gymId }: CardProps) {
  const s = useStore();
  const ex = itemExercise(s, item);
  const rows = setRows(s, date, item);
  const prev = prevFor(s, item.exerciseId, date, gymId);
  const prevSets = prev?.sets || [];
  const summary = rows.filter(x => x && x.done).map(x => setText(x!)).join(' · ');
  return (
    <div class={`ex-card${current ? ' current' : ''}${finished && !open ? ' finished' : ''}`}>
      <div class="ex-card-head" role="button" tabIndex={0} aria-expanded={open} onClick={onToggle}
        onKeyDown={e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onToggle(); } }}>
        <div class="ex-card-num">{finished ? '✓' : index + 1}</div>
        <div class="ex-card-title">
          <div class="ex-card-name">{ex.name}</div>
          <div class="ex-card-target"><b>{item.sets} × {fmtReps(item.repMin, item.repMax)}</b>{item.targetRir ? ` · ${item.targetRir}` : ''}</div>
          {item.note && <div class="ex-card-note">{item.note}</div>}
          {finished && !open && <div class="ex-card-summary">{summary}</div>}
        </div>
      </div>
      {open && (
        <div class="ex-card-body">
          <div class="prev-hint">
            {prev ? `Geçen sefer (${fmtDate(prev.date)}): ${prevSets.map(setText).join(' · ')}` : 'İlk kayıt — kg ve tekrarı gir, ✓ ile seti bitir.'}
          </div>
          <div class="set-row set-head"><div style={{ textAlign: 'center' }}>SET</div><div style={{ textAlign: 'center' }}>KG</div><div style={{ textAlign: 'center' }}>TEKRAR</div><div /></div>
          {rows.map((st, j) => {
            const p = prevSets.find(x => x.order === j) || prevSets[prevSets.length - 1];
            return (
              <div key={j} class={`set-row${st?.done ? ' done' : ''}`}>
                {j >= item.sets
                  ? <button class="set-del" aria-label={`Set ${j + 1} sil`} onClick={() => {
                      const undo = removeSet(date, item, j);
                      if (undo) showToast(`Set ${j + 1} silindi`, () => { undo(); showToast('Geri alındı'); });
                    }}>×</button>
                  : <div class="set-lbl">{j + 1}</div>}
                <NumInput value={fmtKg(st?.kg)} placeholder={p?.kg != null ? fmtKg(p.kg) : 'kg'} inputMode="decimal" enterKeyHint="next"
                  label={`Set ${j + 1} kg`} onInput={v => setField(date, item, j, 'kg', v)} />
                <NumInput value={st?.reps != null ? String(st.reps) : ''} placeholder={p?.reps != null ? String(p.reps) : fmtReps(item.repMin, item.repMax)}
                  inputMode="numeric" enterKeyHint="done" label={`Set ${j + 1} tekrar`} onInput={v => setField(date, item, j, 'reps', v)} />
                <button class="set-check" aria-label={`Set ${j + 1} tamam`} aria-pressed={!!st?.done}
                  onClick={() => toggleSet(date, item, j)}>✓</button>
              </div>
            );
          })}
          <button class="set-add" onClick={() => addSet(date, item)}>+ Set ekle</button>
        </div>
      )}
    </div>
  );
}

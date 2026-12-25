import { useStore } from '../../db/store';
import { mealsFor, isChecked, dayKind } from '../../db/queries';
import { onCheckTap } from '../daily/DailyTab';

export function FoodTab({ date }: { date: string }) {
  const s = useStore();
  const macros = s.settings.app.macros[dayKind(s, date)];
  return (
    <>
      <div class="macro-strip" style={{ margin: '0 0 10px' }}>
        <div class="macro-box"><div class="macro-val" style={{ color: 'var(--drug)' }}>{macros.kcal}</div><div class="macro-lbl">kcal</div></div>
        <div class="macro-box"><div class="macro-val" style={{ color: 'var(--supp)' }}>{macros.protein}</div><div class="macro-lbl">protein</div></div>
        <div class="macro-box"><div class="macro-val" style={{ color: 'var(--pull)' }}>{macros.carb}</div><div class="macro-lbl">karb</div></div>
        <div class="macro-box"><div class="macro-val" style={{ color: 'var(--muted)' }}>{macros.fat}</div><div class="macro-lbl">yağ</div></div>
      </div>
      {mealsFor(s, date).map(m => {
        const k = `meal_${m.id}`, on = isChecked(s, date, k);
        return (
          <button key={m.id} class={`meal-row${on ? ' done' : ''}`} aria-pressed={on} onClick={() => onCheckTap(date, k)}>
            <div class="check-circle">✓</div>
            <div style={{ flex: 1, minWidth: 0, textAlign: 'left' }}>
              <div class="meal-time">{m.time}</div>
              <div class="meal-title" style={{ fontSize: '15px' }}>{m.title}</div>
              <div class="meal-body" style={{ fontSize: '13px' }}>{m.body.split('\n').map((l, i) => <div key={i}>{l}</div>)}</div>
              {m.macro && <div class="meal-macro" style={{ fontSize: '11px' }}>{m.macro}</div>}
            </div>
          </button>
        );
      })}
    </>
  );
}

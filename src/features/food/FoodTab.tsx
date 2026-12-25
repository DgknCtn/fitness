import { Icon } from '../../ui/icons';
import { useStore } from '../../db/store';
import { mealsFor, isChecked, dayKind } from '../../db/queries';
import { onCheckTap } from '../daily/DailyTab';

export function FoodTab({ date }: { date: string }) {
  const s = useStore();
  const macros = s.settings.app.macros[dayKind(s, date)];
  return (
    <>
      <div class="macro-strip flush">
        <div class="macro-box"><div class="macro-val kcal">{macros.kcal}</div><div class="macro-lbl">kcal</div></div>
        <div class="macro-box"><div class="macro-val protein">{macros.protein}</div><div class="macro-lbl">protein</div></div>
        <div class="macro-box"><div class="macro-val carb">{macros.carb}</div><div class="macro-lbl">karb</div></div>
        <div class="macro-box"><div class="macro-val fat">{macros.fat}</div><div class="macro-lbl">yağ</div></div>
      </div>
      {mealsFor(s, date).map(m => {
        const k = `meal_${m.id}`, on = isChecked(s, date, k);
        return (
          <button key={m.id} class={`meal-row${on ? ' done' : ''}`} aria-pressed={on} onClick={() => onCheckTap(date, k)}>
            <div class="check-circle"><Icon name="check" size={14} /></div>
            <div class="meal-text">
              <div class="meal-time">{m.time}</div>
              <div class="meal-title lg">{m.title}</div>
              <div class="meal-body md">{m.body.split('\n').map((l, i) => <div key={i}>{l}</div>)}</div>
              {m.macro && <div class="meal-macro sm">{m.macro}</div>}
            </div>
          </button>
        );
      })}
    </>
  );
}

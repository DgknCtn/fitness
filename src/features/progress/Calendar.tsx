import { useStore } from '../../db/store';
import { calendarMonth } from '../../db/progress';
import { monthGrid, parseDate, MONTHS_TR, DAYS_LONG } from '../../domain/dates';
import { WORKOUT_TYPE_META, type TypeKey } from '../../domain/types';
import { today, hex } from '../../ui/common';
import { cvar } from '../../ui/palette';
import { Icon } from '../../ui/icons';
import { box, useBox } from '../../ui/signals';
import { switchPage } from '../../ui/nav';
import { selectDate, homeTab } from '../home/Home';

const viewMonth = box<{ y: number; m: number } | null>(null);
const DOW = ['Pzt', 'Sal', 'Çar', 'Per', 'Cum', 'Cmt', 'Paz'];

/** Geçmiş günü aç: Bugün ekranında o gün seçilir, setler düzenlenebilir */
export function openDay(d: string) {
  selectDate(d);
  homeTab.set('workout');
  switchPage('home');
}

export function Calendar() {
  const s = useStore();
  const t = useBox(today);
  const tv = parseDate(t);
  const vm = useBox(viewMonth) || { y: tv.getFullYear(), m: tv.getMonth() };
  const days = monthGrid(vm.y, vm.m);
  const info = calendarMonth(s, days);
  const inMonth = (d: string) => parseDate(d).getMonth() === vm.m;
  const count = days.filter(d => inMonth(d) && info.get(d)?.sets).length;
  const go = (k: number) => { const d = new Date(vm.y, vm.m + k, 1); viewMonth.set({ y: d.getFullYear(), m: d.getMonth() }); };
  return (
    <div id="calendar">
      <div class="cal-head">
        <button class="cal-nav" aria-label="Önceki ay" onClick={() => go(-1)}><Icon name="chevLeft" size={20} /></button>
        <div class="cal-title"><div>{MONTHS_TR[vm.m]} {vm.y}</div><div class="cal-sub">{count} antrenman</div></div>
        <button class="cal-nav" aria-label="Sonraki ay" onClick={() => go(1)}><Icon name="chevRight" size={20} /></button>
      </div>
      <div class="cal-grid" role="grid">
        {DOW.map(d => <div key={d} class="cal-dow">{d}</div>)}
        {days.map(d => {
          const x = info.get(d);
          const c = x ? hex(x.color) : undefined;
          const pd = parseDate(d);
          const label = `${pd.getDate()} ${MONTHS_TR[pd.getMonth()]} ${DAYS_LONG[pd.getDay()]}${x ? `, ${WORKOUT_TYPE_META[x.tk as TypeKey].name}, ${x.sets} set` : ''}`;
          return (
            <button key={d} class={`cal-day${inMonth(d) ? '' : ' out'}${d === t ? ' today' : ''}${x ? ' has' : ''}${x?.sets ? ' has-sets' : ''}`}
              data-date={d} aria-label={label} disabled={d > t}
              style={c ? cvar({ c }) : undefined} onClick={() => openDay(d)}>
              <span class="cal-num">{pd.getDate()}</span>
              {x?.sets ? <span class="cal-type">{WORKOUT_TYPE_META[x.tk as TypeKey].short}</span> : null}
              {x?.cardio ? <span class="cal-dot" aria-hidden="true" /> : null}
            </button>
          );
        })}
      </div>
      <div class="cal-legend">Bir güne dokun: o günün antrenmanı açılır, setleri düzeltebilirsin.<br /><span class="cal-dot inline" /> cardio yapılan gün</div>
    </div>
  );
}

import { cvar } from '../../ui/palette';
import { useStore } from '../../db/store';
import { scheduleFor, isChecked, pillKey, dayStats, metaFor, slotFor, hasMorningTemplate } from '../../db/queries';
import { toggleCheck, setDateSlot } from '../../db/actions';
import { switchPage } from '../../ui/nav';
import { timeToMins } from '../../domain/dates';
import { today, nowTick } from '../../ui/common';
import { useBox } from '../../ui/signals';

export function onCheckTap(date: string, key: string) {
  toggleCheck(date, key);
  navigator.vibrate?.(10);
}

export function DailyTab({ date }: { date: string }) {
  const s = useStore();
  const t = useBox(today);
  useBox(nowTick);
  const st = dayStats(s, date, t);
  const isToday = date === t, isPast = date < t;
  const now = new Date(), nowMins = now.getHours() * 60 + now.getMinutes();
  const pct = st.cTotal ? Math.round(st.cDone / st.cTotal * 100) : 0;
  return (
    <>
      <div class="daily-progress">
        <div class="dp-top"><div class="dp-val">{st.cDone}/{st.cTotal}</div><div class="dp-lbl">{pct === 100 ? 'Hepsi tamam' : 'tamamlandı'}</div></div>
        <div class="dp-bar" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100}><div class="dp-fill" style={cvar({ w: pct + '%' })} /></div>
      </div>
      {metaFor(s, date).isTraining && <SlotSwitch date={date} />}
      <div class="timeline">
        {scheduleFor(s, date).map(item => {
          const n = item.pills.length;
          const dn = item.pills.filter(p => isChecked(s, date, pillKey(item, p))).length;
          const mins = timeToMins(item.time);
          let cls = '';
          if (n > 0 && dn === n) cls = 'done';
          else if (n > 0 && (isPast || (isToday && mins < nowMins - 30))) cls = 'missed';
          else if (isToday && Math.abs(mins - nowMins) <= 30) cls = 'now';
          return (
            <div key={item.id} class={`t-item ${cls}`}>
              <div class="t-time">{item.time}</div>
              <div class="t-body">
                <div class="t-title">{item.title}</div>
                <div class="t-pills">
                  {item.pills.map(p => {
                    const k = pillKey(item, p), on = isChecked(s, date, k);
                    return <button key={p.id} class={`pill pill-${p.c}${on ? ' done' : ''}`} aria-pressed={on} onClick={() => onCheckTap(date, k)}>{p.t}</button>;
                  })}
                </div>
              </div>
              {n > 0 && <div class="t-count">{dn}/{n}</div>}
            </div>
          );
        })}
      </div>
    </>
  );
}

function SlotSwitch({ date }: { date: string }) {
  const s = useStore();
  const slot = slotFor(s, date);
  const ready = hasMorningTemplate(s);
  return (
    <div class="slot-switch" role="group" aria-label="Antrenman saati">
      <span class="slot-lbl">Antrenman</span>
      {(['am', 'pm'] as const).map(k => (
        <button key={k} class={`mini-chip${slot === k ? ' on' : ''}`} aria-pressed={slot === k} data-slot={k}
          onClick={() => setDateSlot(date, k)}>{k === 'am' ? 'Sabah 07:00' : 'Akşam'}</button>
      ))}
      {slot === 'am' && !ready && <button class="link-btn" onClick={() => switchPage('edit')}>Sabah şablonu yok, oluştur</button>}
    </div>
  );
}

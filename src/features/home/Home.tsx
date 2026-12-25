import { box, useBox } from '../../ui/signals';
import { useStore } from '../../db/store';
import { metaFor, dayStats, scheduleFor, typeKeyFor, defaultTypeKey } from '../../db/queries';
import { DAYS_TR, MONTHS_TR, weekDates, parseDate, timeToMins } from '../../domain/dates';
import { WORKOUT_TYPE_META, TYPE_KEYS, type TypeKey } from '../../domain/types';
import { today, nowTick, hex } from '../../ui/common';
import { openSheet, closeSheet } from '../../ui/sheet';
import { showToast } from '../../ui/toast';
import { setDayType } from '../../db/actions';
import { WorkoutTab } from '../workout/WorkoutTab';
import { DailyTab } from '../daily/DailyTab';
import { FoodTab } from '../food/FoodTab';

export type HomeTab = 'workout' | 'daily' | 'food';
export const selectedDate = box<string>(today.get());
export const homeTab = box<HomeTab | null>(null);

// Gece yarısı geçtiyse seçili günü bugüne taşı
let lastToday = today.get();
today.sub(() => {
  if (selectedDate.get() === lastToday) selectedDate.set(today.get());
  lastToday = today.get();
});

export function selectDate(d: string) { selectedDate.set(d); }

export function Home() {
  const s = useStore();
  const date = useBox(selectedDate);
  const t = useBox(today);
  useBox(nowTick);
  let tab = useBox(homeTab);
  const meta = metaFor(s, date);
  const st = dayStats(s, date, t);
  if (tab === null) {
    tab = meta.isTraining && st.wDone < st.wTotal ? 'workout' : 'daily';
    homeTab.set(tab);
  }
  const now = new Date();
  const hhmm = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
  return (
    <div class="page active" id="page-home">
      <div class="header">
        <div class="header-left">
          <h1>SPOR</h1>
          <div class="date-str" id="date-str">{`${now.getDate()} ${MONTHS_TR[now.getMonth()]} ${now.getFullYear()} — ${DAYS_TR[now.getDay()]}`}</div>
        </div>
        <div class="next-chip">
          <div class="next-label"><span id="time-now">{hhmm}</span> · SIRADAKİ</div>
          <div class="next-text" id="next-text">{nextText(s, date, t)}</div>
        </div>
      </div>
      <DayTabs date={date} todayStr={t} />
      <div class="seg" id="home-seg" role="tablist">
        {([['workout', 'Antrenman', meta.isTraining ? `${st.wDone}/${st.wTotal}` : 'dinlenme'],
          ['daily', 'Günlük', `${st.cDone}/${st.cTotal}`],
          ['food', 'Beslenme', `${st.fDone}/${st.fTotal}`]] as const).map(([k, label, count]) => (
          <button key={k} class={`seg-btn${tab === k ? ' active' : ''}`} data-tab={k} role="tab" aria-selected={tab === k}
            onClick={() => { homeTab.set(k); document.getElementById('day-content')!.scrollTop = 0; }}>
            {label}<span class="seg-count" id={`seg-c-${k}`}>{count}</span>
          </button>
        ))}
      </div>
      <div class="content" id="day-content">
        <DayBar date={date} />
        {tab === 'workout' ? <WorkoutTab date={date} /> : tab === 'food' ? <FoodTab date={date} /> : <DailyTab date={date} />}
      </div>
    </div>
  );
}

function nextText(s: ReturnType<typeof useStore>, date: string, t: string): string {
  const sched = scheduleFor(s, date);
  if (date === t) {
    const now = new Date(), mins = now.getHours() * 60 + now.getMinutes();
    const next = sched.find(x => timeToMins(x.time) > mins);
    return next ? `${next.time} ${next.title}` : 'Bugün bitti 🎉';
  }
  return sched[0] ? `${sched[0].time} ${sched[0].title}` : '—';
}

function DayTabs({ date, todayStr }: { date: string; todayStr: string }) {
  const s = useStore();
  return (
    <div class="day-tabs" id="day-tabs">
      {weekDates(date).map(d => {
        const tk = typeKeyFor(s, d);
        const meta = WORKOUT_TYPE_META[tk];
        return (
          <button key={d} class={`day-tab c-${meta.color}${d === todayStr ? ' today' : ''}${d === date ? ' active' : ''}`}
            data-date={d} onClick={() => selectDate(d)} aria-pressed={d === date}
            aria-label={`${DAYS_TR[parseDate(d).getDay()]} ${parseDate(d).getDate()}, ${meta.name}`}>
            <span class="day-name">{DAYS_TR[parseDate(d).getDay()]}</span>
            <span class="day-num">{parseDate(d).getDate()}</span>
            <span class="day-type">{meta.short}</span>
          </button>
        );
      })}
    </div>
  );
}

function DayBar({ date }: { date: string }) {
  const s = useStore();
  const meta = metaFor(s, date);
  const c = hex(meta.color);
  const overridden = !!s.settings.app.dateWorkoutType[date];
  const t = useBox(today);
  const away = !weekDates(t).includes(date);
  return (
    <div class="day-header-badge">
      {away && <button class="badge back-today" onClick={() => selectDate(t)} aria-label="Bugüne dön">‹ Bugün</button>}
      <button class="badge" style={{ background: c + '1f', color: c, padding: '7px 14px', fontSize: '13px', border: 'none' }}
        onClick={() => openTypePicker(date)} aria-label={`Gün tipi: ${meta.name}. Değiştir`}>{meta.name} ▾</button>
      {overridden && (
        <button class="badge" style={{ background: 'rgba(255,221,107,.12)', color: 'var(--drug)', padding: '7px 12px', border: 'none' }}
          onClick={() => { setDayType(date, defaultTypeKey(s, date)); showToast('Varsayılana döndürüldü'); }}>× varsayılana dön</button>
      )}
    </div>
  );
}

export function TypeList({ current, defaultKey, onPick }: { current: TypeKey; defaultKey?: TypeKey; onPick: (k: TypeKey) => void }) {
  return (
    <>
      {TYPE_KEYS.map(key => {
        const meta = WORKOUT_TYPE_META[key];
        const active = key === current, c = hex(meta.color);
        return (
          <button key={key} class="edit-row" onClick={() => onPick(key)}
            style={{ width: '100%', textAlign: 'left', marginBottom: '6px', minHeight: '56px', color: 'inherit', ...(active ? { borderColor: c } : {}) }}>
            <div class="color-dot" style={{ background: c }} />
            <div style={{ flex: 1 }}>
              <div class="edit-row-title" style={active ? { color: c } : {}}>
                {meta.name}{key === defaultKey && <span style={{ fontSize: '10px', color: 'var(--muted)', fontWeight: 400 }}> (varsayılan)</span>}
              </div>
              <div class="edit-row-time">{meta.isTraining ? 'Antrenman günü' : 'Dinlenme günü'}</div>
            </div>
            {active && <div style={{ color: c, fontSize: '18px', fontWeight: 700 }}>✓</div>}
          </button>
        );
      })}
    </>
  );
}

export function openTypePicker(date: string) {
  openSheet({
    title: 'Antrenman Tipini Seç',
    render: () => {
      const s = useStore();
      return <TypeList current={typeKeyFor(s, date)} defaultKey={defaultTypeKey(s, date)}
        onPick={k => { setDayType(date, k); closeSheet(); showToast(`✓ ${WORKOUT_TYPE_META[k].name} seçildi`); }} />;
    },
  });
}

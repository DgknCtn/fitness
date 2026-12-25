import { useStore } from '../../db/store';
import { weekly, weightTrend, strengthTrends, bodySeries, muscleName } from '../../db/progress';
import { addDays, fmtDate } from '../../domain/dates';
import { fmtKg } from '../../domain/parse';
import { today } from '../../ui/common';
import { useBox } from '../../ui/signals';
import { LineChart } from './Chart';
import { LABEL, cvar } from '../../ui/palette';
import { fmtVolume } from '../workout/WorkoutBar';

const sign = (n: number, unit = '') => `${n > 0 ? '+' : ''}${String(n).replace('.', ',')}${unit}`;
const cls = (n: number | null, goodUp = true) => n == null || n === 0 ? 'same' : (n > 0) === goodUp ? 'down-good' : 'up-bad';

/** Haftalık hedef aralık (kas grubu başına çalışma seti) */
const SET_ZONE = [10, 20];

export function Summary() {
  const s = useStore();
  const t = useBox(today);
  const w = weekly(s, t);
  const wt = weightTrend(s, t);
  const st = strengthTrends(s, t).slice(0, 6);
  const waist = bodySeries(s, 'bel');
  const waistNow = waist[waist.length - 1];
  const waistOld = waistNow ? [...waist].reverse().find(p => p.date <= addDays(waistNow.date, -21)) : undefined;
  const muscles = Object.entries(w.muscles).sort((a, b) => b[1] - a[1]);
  const maxSets = Math.max(SET_ZONE[1], ...muscles.map(m => m[1]));
  const recent = wt.pts.filter(p => p.date > addDays(t, -90));
  const recentAvg = wt.avg.filter(p => p.date > addDays(t, -90));
  return (
    <div id="progress-summary">
      <div class="sec-title">BU HAFTA <span class="sec-sub">{fmtDate(w.weekStart)} – {fmtDate(addDays(w.weekStart, 6))}</span></div>
      <div class="sum-grid" id="week-summary">
        <div class="sum-box"><div class="sum-val">{w.sessions}</div><div class="sum-lbl">antrenman</div></div>
        <div class="sum-box"><div class="sum-val">{fmtVolume(w.volume)}</div><div class="sum-lbl">hacim{w.volumeDelta != null && w.sessions > 0 && <span class={`tr ${cls(w.volumeDelta)}`}> {sign(w.volumeDelta, '%')}</span>}</div></div>
        <div class="sum-box"><div class="sum-val">{w.cardioMin} dk</div><div class="sum-lbl">cardio</div></div>
      </div>

      <div class="sec-title">KİLO</div>
      <div class="chart-card" id="weight-trend">
        <div class="trend-row">
          <div><div class="trend-val">{wt.lastAvg != null ? fmtKg(wt.lastAvg) : '—'} <span class="trend-unit">kg</span></div><div class="trend-lbl">7 günlük ortalama</div></div>
          <div class="tr-right">
            <div class={`trend-val sm ${cls(wt.weeklyChange, false)}`}>{wt.weeklyChange != null ? sign(wt.weeklyChange, ' kg') : '—'}</div>
            <div class="trend-lbl">haftalık değişim</div>
          </div>
        </div>
        {recent.length >= 2 ? <LineChart id="wt" color={LABEL.accent} points={recent} avg={recentAvg} />
          : <div class="chart-empty">Ortalama için birkaç gün kilo gir (Vücut sekmesi)</div>}
        <div class="trend-foot">
          <span>Bel: {waistNow ? `${fmtKg(waistNow.v)} cm` : '—'}{waistNow && waistOld && <span class={`tr ${cls(Math.round((waistNow.v - waistOld.v) * 10) / 10, false)}`}> {sign(Math.round((waistNow.v - waistOld.v) * 10) / 10, ' cm')} ({fmtDate(waistOld.date)}'den beri)</span>}</span>
        </div>
      </div>

      <div class="sec-title">GÜÇ TRENDİ <span class="sec-sub">son 4 hafta · tahmini 1RM</span></div>
      <div class="chart-card" id="strength-trend">
        {st.length ? st.map(x => (
          <div key={x.id} class="str-row">
            <span class="str-name">{x.name}</span>
            <span class="str-val">{fmtKg(x.now)} kg</span>
            <span class={`str-pct ${cls(x.pct)}`}>{sign(x.pct, '%')}</span>
          </div>
        )) : <div class="chart-empty">Karşılaştırma için 4 haftadan uzun kayıt gerekli</div>}
      </div>

      <div class="sec-title">HAFTALIK SET <span class="sec-sub">kas grubu · hedef {SET_ZONE[0]}–{SET_ZONE[1]}</span></div>
      <div class="chart-card" id="muscle-sets">
        {muscles.length ? muscles.map(([m, n]) => (
          <div key={m} class="ms-row">
            <span class="ms-name">{muscleName(m)}</span>
            <span class="ms-bar" role="img" aria-label={`${muscleName(m)}: ${n} set`}>
              <span class="ms-zone" style={cvar({ zl: `${SET_ZONE[0] / maxSets * 100}%`, zw: `${(SET_ZONE[1] - SET_ZONE[0]) / maxSets * 100}%` })} />
              <span class={`ms-fill${n >= SET_ZONE[0] ? ' ok' : ''}`} style={cvar({ w: `${n / maxSets * 100}%` })} />
            </span>
            <span class="ms-n">{n}{w.prevMuscles[m] != null && <span class="ms-prev"> / {w.prevMuscles[m]}</span>}</span>
          </div>
        )) : <div class="chart-empty">Bu hafta henüz tamamlanan set yok</div>}
        {muscles.length > 0 && <div class="trend-foot">bu hafta / geçen hafta</div>}
      </div>
    </div>
  );
}

import { box, useBox } from '../../ui/signals';
import { useStore, type State } from '../../db/store';
import { exerciseSets, typesOf } from '../../db/queries';
import { saveMeasurement, deleteMeasurement, saveQuickWeight } from '../../db/actions';
import { fmtDate, fmtDateLong, todayStr } from '../../domain/dates';
import { numIn, uid, upperTR, fmtKg } from '../../domain/parse';
import { WORKOUT_TYPE_META, TYPE_KEYS, METRIC_KEYS, type Measurement, type MetricKey, type Exercise, type SetLog } from '../../domain/types';
import { hex } from '../../ui/common';
import { openSheet, closeSheet } from '../../ui/sheet';
import { showToast } from '../../ui/toast';
import { LineChart, Spark } from './Chart';
import { Summary } from './Summary';
import { Calendar } from './Calendar';
import { seriesFor, recordsFor, weightTrend } from '../../db/progress';
import { today } from '../../ui/common';
import { addDays } from '../../domain/dates';
import { fmtVolume } from '../workout/WorkoutBar';

type TrackTab = 'summary' | 'calendar' | 'exercises' | 'body';
export const trackTab = box<TrackTab>('summary');
const TABS: [TrackTab, string][] = [['summary', 'Özet'], ['calendar', 'Takvim'], ['exercises', 'Hareketler'], ['body', 'Vücut']];

export const METRICS: { key: MetricKey; label: string; unit: string; color: string }[] = [
  { key: 'kilo', label: 'Kilo', unit: 'kg', color: '#ff6b8a' },
  { key: 'gogus', label: 'Göğüs', unit: 'cm', color: '#6b9fff' },
  { key: 'bel', label: 'Bel', unit: 'cm', color: '#6bffa0' },
  { key: 'kalca', label: 'Kalça', unit: 'cm', color: '#6be8ff' },
  { key: 'kol', label: 'Kol', unit: 'cm', color: '#ffb86b' },
  { key: 'bacak', label: 'Bacak', unit: 'cm', color: '#a8ff6b' },
  { key: 'omuz', label: 'Omuz', unit: 'cm', color: '#c06bff' },
  { key: 'yag', label: 'Vücut Yağ', unit: '%', color: '#ffdd6b' },
];

const activeMetric = box<MetricKey>('kilo');
const activeEx = box<string | null>(null);
const openSections = box<Set<string> | null>(null);

export const sortedMeasurements = (s: State) => Object.values(s.measurements).sort((a, b) => a.date.localeCompare(b.date));

export function TrackPage() {
  const s = useStore();
  const entries = sortedMeasurements(s);
  const tab = useBox(trackTab);
  return (
    <div class="page active" id="page-track">
      <div class="header">
        <div class="header-left"><h1>GELİŞİM</h1><div class="date-str" id="track-date-str">İLERLEME TAKİBİ</div></div>
        <div class="header-right">
          <button class="notif-btn" onClick={() => openMeasurementSheet(null)} style={{ color: 'var(--supp)', borderColor: 'rgba(168,255,107,.3)' }}>+ Ekle</button>
        </div>
      </div>
      <div class="seg track-seg" id="track-seg" role="tablist">
        {TABS.map(([k, label]) => (
          <button key={k} class={`seg-btn${tab === k ? ' active' : ''}`} data-tab={k} role="tab" aria-selected={tab === k}
            onClick={() => trackTab.set(k)}>{label}</button>
        ))}
      </div>
      <div class="track-content">
        {tab === 'summary' && <Summary />}
        {tab === 'calendar' && <Calendar />}
        {tab === 'exercises' && <ExerciseProgress />}
        {tab === 'body' && <>
          <QuickWeight />
          <StatStrip entries={entries} />
          <MetricChart entries={entries} />
          <div class="history-header" style={{ marginTop: '6px' }}><div class="history-title">KAYITLAR</div></div>
          <div id="measure-history">
            {[...entries].reverse().map(e => (
              <button key={e.id} class="measure-entry" style={{ width: '100%', textAlign: 'left' }} onClick={() => openMeasurementSheet(e.id)}>
                <div class="measure-entry-top">
                  <div>
                    <div class="measure-date">{fmtDateLong(e.date)}</div>
                    <div class="measure-weight">{e.kilo ?? '—'} <span class="measure-weight-lbl">kg</span></div>
                    {e.notes && <div style={{ fontSize: '11px', color: 'var(--muted)', marginTop: '4px' }}>{e.notes}</div>}
                  </div>
                  <div style={{ color: 'var(--dim)', fontSize: '18px' }}>›</div>
                </div>
                {METRICS.some(m => m.key !== 'kilo' && e[m.key] != null) && (
                  <div class="measure-tags">
                    {METRICS.filter(m => m.key !== 'kilo' && e[m.key] != null).map(m => <span key={m.key} class="measure-tag">{m.label}: {e[m.key]}{m.unit}</span>)}
                  </div>
                )}
              </button>
            ))}
          </div>
        </>}
      </div>
    </div>
  );
}

function QuickWeight() {
  return (
    <div class="quick-w">
      <label class="qw-lbl" for="qw-input">Bugünkü kilo</label>
      <input id="qw-input" type="text" inputMode="decimal" placeholder="kg" />
      <button onClick={() => {
        const inp = document.getElementById('qw-input') as HTMLInputElement;
        const v = numIn(inp.value, 20, 400);
        if (v === '' || v === null) { showToast('Geçerli bir kilo gir (20–400)'); return; }
        saveQuickWeight(v);
        inp.value = ''; inp.blur();
        showToast(`✓ ${v} kg kaydedildi`);
      }}>Kaydet</button>
    </div>
  );
}

function StatStrip({ entries }: { entries: Measurement[] }) {
  const s = useStore();
  const wt = weightTrend(s, useBox(today));
  const last = entries[entries.length - 1], prev = entries[entries.length - 2];
  if (!last) {
    return (
      <div class="stat-strip" id="stat-strip">
        <div class="stat-card" style={{ gridColumn: '1/-1', textAlign: 'center', color: 'var(--muted)', fontSize: '13px', padding: '20px' }}>
          Henüz ölçüm yok.<br /><span style={{ color: 'var(--push)', fontSize: '12px' }}>Sağ üstten + Ekle'ye bas.</span>
        </div>
      </div>
    );
  }
  const delta = prev && last.kilo != null && prev.kilo != null ? last.kilo - prev.kilo : null;
  const dStr = delta === null ? '' : delta > 0 ? `▲ +${delta.toFixed(1)} kg` : delta < 0 ? `▼ ${delta.toFixed(1)} kg` : '— değişim yok';
  const dCls = delta === null ? 'same' : delta > 0 ? 'up' : delta < 0 ? 'down' : 'same';
  return (
    <div class="stat-strip" id="stat-strip">
      <div class="stat-card accent">
        <div class="stat-val">{last.kilo ?? '—'}</div>
        <div class="stat-lbl">kg · Son ölçüm</div>
        <div class={`stat-delta ${dCls}`}>{dStr}</div>
      </div>
      <div class="stat-card">
        <div class="stat-val">{wt.lastAvg != null ? fmtKg(wt.lastAvg) : '—'}</div>
        <div class="stat-lbl">kg · 7 gün ort.</div>
        <div class="stat-delta same" style={{ fontSize: '11px' }}>{wt.weeklyChange != null ? `haftalık ${wt.weeklyChange > 0 ? '+' : ''}${wt.weeklyChange} kg` : `${fmtDate(last.date)} · ${entries.length} kayıt`}</div>
      </div>
    </div>
  );
}

function MetricChart({ entries }: { entries: Measurement[] }) {
  const key = useBox(activeMetric);
  const m = METRICS.find(x => x.key === key)!;
  const valid = entries.filter(e => e[m.key] != null).slice(-30);
  const avg = weightTrend(useStore(), useBox(today)).avg;
  const vals = valid.map(e => e[m.key]!);
  return (
    <>
      <div class="metric-tabs" id="metric-tabs" role="tablist">
        {METRICS.map(x => (
          <button key={x.key} role="tab" aria-selected={x.key === key} class={`metric-tab${x.key === key ? ' active' : ''}`}
            style={x.key === key ? { borderColor: x.color, color: x.color } : {}} onClick={() => activeMetric.set(x.key)}>{x.label}</button>
        ))}
      </div>
      <div class="chart-card">
        <div class="chart-card-header">
          <div class="chart-title" id="chart-title">{upperTR(m.label)} ({m.unit})</div>
          <div class="chart-range" id="chart-range">{valid.length >= 2 ? `${Math.min(...vals).toFixed(1)} – ${Math.max(...vals).toFixed(1)} ${m.unit}` : ''}</div>
        </div>
        <div id="chart-area">
          {valid.length < 2 ? <div class="chart-empty">En az 2 ölçüm gerekli</div>
            : <LineChart id={m.key} color={m.color} points={valid.map(e => ({ date: e.date, v: e[m.key]! }))}
              avg={m.key === 'kilo' ? avg.filter(p => p.date >= valid[0].date) : undefined} />}
        </div>
      </div>
    </>
  );
}

// ── Egzersiz ilerlemesi ──
export interface ExLog { date: string; weight: number; sets: SetLog[] }

/** Oturum başına en ağır tamamlanmış set (H8) */
export function exerciseLogs(s: State, exId: string): ExLog[] {
  const by = new Map<string, ExLog>();
  for (const x of exerciseSets(s, exId)) {
    const ses = s.sessions[x.sessionId];
    if (!ses) continue;
    let l = by.get(ses.id);
    if (!l) { l = { date: ses.date, weight: -Infinity, sets: [] }; by.set(ses.id, l); }
    if (x.done || x.kg != null || x.reps != null) l.sets.push(x);
    if (x.done && x.kind !== 'warmup' && x.kg != null && x.kg > l.weight) l.weight = x.kg;
  }
  return [...by.values()].filter(l => l.weight > -Infinity)
    .map(l => ({ ...l, sets: l.sets.sort((a, b) => a.order - b.order) }))
    .sort((a, b) => a.date.localeCompare(b.date));
}

export function progressSections(s: State) {
  const claimed = new Set<string>();
  const sections: { tk: string; name: string; color: string; items: Exercise[] }[] = [];
  for (const tk of TYPE_KEYS) {
    const meta = WORKOUT_TYPE_META[tk];
    if (!meta.isTraining) continue;
    const items: Exercise[] = [];
    for (const it of s.templates[tk]?.items || []) {
      if (claimed.has(it.exerciseId) || !s.exercises[it.exerciseId]) continue;
      claimed.add(it.exerciseId);
      items.push(s.exercises[it.exerciseId]);
    }
    if (items.length) sections.push({ tk, name: meta.name, color: meta.color, items });
  }
  const archived = Object.values(s.exercises).filter(e => !claimed.has(e.id) && exerciseSets(s, e.id).length)
    .sort((a, b) => a.name.localeCompare(b.name, 'tr'));
  if (archived.length) sections.push({ tk: 'archive', name: 'Arşiv', color: 'swim', items: archived });
  return sections;
}

function ExerciseProgress() {
  const s = useStore();
  const act = useBox(activeEx);
  let open = useBox(openSections);
  const sections = progressSections(s);
  if (!sections.length) return <div id="ex-selector"><div style={{ color: 'var(--dim)', fontSize: '12px' }}>Henüz egzersiz eklenmedi.</div></div>;
  if (open === null) { open = new Set(sections.length ? [sections[0].tk] : []); openSections.set(open); }
  const toggle = (tk: string) => { const n = new Set(open); if (n.has(tk)) n.delete(tk); else n.add(tk); openSections.set(n); };
  return (
    <div id="ex-selector">
      {sections.map(sec => {
        const isOpen = open!.has(sec.tk), c = hex(sec.color);
        return (
          <div key={sec.tk} class="ex-acc">
            <button class="ex-acc-head" style={{ width: '100%' }} aria-expanded={isOpen} onClick={() => toggle(sec.tk)}>
              <span class="ex-acc-caret">{isOpen ? '▾' : '▸'}</span>
              <span class="color-dot" style={{ background: c }} />
              <span class="ex-acc-title">{upperTR(sec.name)}</span>
              <span class="ex-acc-count">{sec.items.length}</span>
            </button>
            {isOpen && (
              <div class="ex-acc-body">
                {sec.items.map(ex => <ExRow key={ex.id} ex={ex} color={sec.tk === 'archive' ? hex('push') : c} archived={sec.tk === 'archive'} open={act === ex.id} />)}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}

function ExRow({ ex, color, archived, open }: { ex: Exercise; color: string; archived: boolean; open: boolean }) {
  const s = useStore();
  const logs = exerciseLogs(s, ex.id);
  const types = typesOf(s, ex.id);
  const sub = archived ? ' · Silinmiş hareket' : types.length > 1 ? ` · ${types.map(t => WORKOUT_TYPE_META[t].name).join('+')}` : '';
  const last = logs.length ? `${fmtKg(logs[logs.length - 1].weight)} kg` : '—';
  return (
    <div class="ex-item">
      <button class="ex-item-head" style={{ width: '100%' }} aria-expanded={open} onClick={() => activeEx.set(open ? null : ex.id)}>
        <div class="ex-item-name">{ex.name}<span class="ex-item-sub">{sub}</span></div>
        <div class="ex-item-right">
          <span class="ex-item-last" style={{ color }}>{last}</span>
          <span class="ex-item-delta"><Delta logs={logs} /></span>
          <span class="ex-item-spark"><Spark values={logs.map(l => l.weight)} color={color} /></span>
        </div>
      </button>
      {open && <div class="ex-item-detail"><ExDetail logs={logs} color={color} id={ex.id} /></div>}
    </div>
  );
}

export function Delta({ logs }: { logs: ExLog[] }) {
  if (logs.length < 2) return null;
  const d = logs[logs.length - 1].weight - logs[logs.length - 2].weight;
  if (d > 0) return <span style={{ color: 'var(--supp)' }}>▲+{d.toFixed(1)}</span>;
  if (d < 0) return <span style={{ color: 'var(--push)' }}>▼{d.toFixed(1)}</span>;
  return <span style={{ color: 'var(--muted)' }}>—</span>;
}

type ExMetric = 'top' | 'e1rm' | 'volume';
const exMetric = box<ExMetric>('top');
const exRange = box<'1m' | '3m' | 'all'>('3m');

export function ExDetail({ logs, color, id }: { logs: ExLog[]; color: string; id: string }) {
  const s = useStore();
  const t = useBox(today);
  const metric = useBox(exMetric), range = useBox(exRange);
  if (logs.length === 0) return <div class="chart-empty">Henüz kayıt yok — Bugün › Antrenman sekmesinde set gir</div>;
  const rec = recordsFor(s, id);
  const from = range === '1m' ? addDays(t, -30) : range === '3m' ? addDays(t, -91) : '';
  const series = seriesFor(s, id).filter(p => p.date >= from);
  const pts = series.map(p => ({ date: p.date, v: metric === 'top' ? p.topKg : metric === 'e1rm' ? p.e1rm : p.volume }))
    .filter((p): p is { date: string; v: number } => p.v != null);
  const fmt = metric === 'volume' ? (v: number) => Math.round(v).toLocaleString('tr-TR') : (v: number) => fmtKg(Math.round(v * 10) / 10);
  return <>
    <div class="pr-strip">
      <div class="pr-cell"><div class="pr-v">{rec.maxKg ? `${fmtKg(rec.maxKg.kg)}×${rec.maxKg.reps}` : '—'}</div><div class="pr-l">en ağır</div></div>
      <div class="pr-cell"><div class="pr-v">{rec.bestE1rm ? fmtKg(rec.bestE1rm.value) : '—'}</div><div class="pr-l">tahmini 1RM</div></div>
      <div class="pr-cell"><div class="pr-v">{rec.repsAtKg.slice(0, 3).map(r => `${fmtKg(r.kg)}×${r.reps}`).join(' ') || '—'}</div><div class="pr-l">kiloya göre en çok tekrar</div></div>
    </div>
    <div class="chip-row">
      {([['top', 'En ağır'], ['e1rm', '1RM'], ['volume', 'Hacim']] as const).map(([k, l]) =>
        <button key={k} class={`mini-chip${metric === k ? ' on' : ''}`} aria-pressed={metric === k} onClick={() => exMetric.set(k)}>{l}</button>)}
      <span class="chip-gap" />
      {([['1m', '1 ay'], ['3m', '3 ay'], ['all', 'Tümü']] as const).map(([k, l]) =>
        <button key={k} class={`mini-chip${range === k ? ' on' : ''}`} aria-pressed={range === k} onClick={() => exRange.set(k)}>{l}</button>)}
    </div>
    {pts.length < 2 ? <div class="chart-empty">Bu aralıkta grafik için en az 2 kayıt gerekli</div>
      : <LineChart id={'ex' + id + metric} color={color} points={pts} fmt={fmt} />}
    {metric === 'volume' && pts.length > 0 && <div class="trend-foot">Son hacim: {fmtVolume(pts[pts.length - 1].v)}</div>}
    <LogList logs={logs} color={color} />
  </>;
}

function LogList({ logs, color }: { logs: ExLog[]; color: string }) {
  const sorted = [...logs].reverse().slice(0, 8);
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '4px', marginTop: '4px' }}>
      {sorted.map((e, i) => {
        const prev = sorted[i + 1];
        const d = prev ? e.weight - prev.weight : null;
        const setsStr = e.sets.map(x => x.reps != null ? `${fmtKg(x.kg)}×${x.reps}` : fmtKg(x.kg)).join(' · ');
        return (
          <div key={e.date} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '7px 0', borderBottom: '1px solid var(--border)', gap: '8px' }}>
            <span style={{ fontFamily: "'DM Mono',monospace", fontSize: '12px', color: 'var(--muted)', minWidth: 0 }}>
              {fmtDateLong(e.date)}{setsStr && <><br /><span style={{ fontSize: '11px', color: 'var(--dim)' }}>{setsStr}</span></>}
            </span>
            <span style={{ fontFamily: "'DM Mono',monospace", fontSize: '13px', fontWeight: 600, color, whiteSpace: 'nowrap' }}>
              {fmtKg(e.weight)} kg {d === null ? '' : d > 0 ? <span style={{ color: 'var(--supp)' }}>▲ +{d.toFixed(1)}</span> : d < 0 ? <span style={{ color: 'var(--push)' }}>▼ {d.toFixed(1)}</span> : <span style={{ color: 'var(--muted)' }}>—</span>}
            </span>
          </div>
        );
      })}
    </div>
  );
}

// ── Ölçüm formu ──
export function openMeasurementSheet(id: string | null) {
  openSheet({
    title: id ? 'Ölçümü Düzenle' : 'Ölçüm Ekle',
    render: () => {
      const s = useStore();
      const e: Partial<Measurement> = (id && s.measurements[id]) || { date: todayStr() };
      return <>
        <label class="f-label" for="m-date">Tarih</label>
        <input class="f-input mono" id="m-date" type="date" defaultValue={e.date || todayStr()} />
        <label class="f-label" for="m-kilo">Kilo (kg)</label>
        <input class="f-input mono" id="m-kilo" type="text" inputMode="decimal" defaultValue={e.kilo != null ? String(e.kilo) : ''} placeholder="82.5" />
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px' }}>
          {METRICS.filter(m => m.key !== 'kilo').map(m => (
            <div key={m.key}>
              <label class="f-label" style={{ marginTop: '10px' }} for={`m-${m.key}`}>{m.label} ({m.unit})</label>
              <input class="f-input mono" id={`m-${m.key}`} type="text" inputMode="decimal" defaultValue={e[m.key] != null ? String(e[m.key]) : ''} placeholder="—" />
            </div>
          ))}
        </div>
        <label class="f-label" style={{ marginTop: '12px' }} for="m-notes">Not</label>
        <input class="f-input" id="m-notes" defaultValue={e.notes || ''} placeholder="Sabah aç karnına vb." />
        {id && <button class="big-btn danger" style={{ margin: '22px 0 0' }} onClick={() => {
          closeSheet();
          const undo = deleteMeasurement(id);
          showToast('Ölçüm silindi', () => { undo(); showToast('Geri alındı'); });
        }}>🗑 Ölçümü Sil</button>}
      </>;
    },
    onSave: () => {
      const g = (k: string) => document.getElementById(k) as HTMLInputElement;
      const kn = numIn(g('m-kilo').value, 20, 400);
      if (kn === '' || kn === null) { g('m-kilo').classList.add('invalid'); showToast('Geçerli bir kilo gir (20–400)'); return false; }
      const obj: Measurement = { id: id || uid('m_'), date: g('m-date').value || todayStr(), kilo: kn };
      let bad: string | null = null;
      for (const m of METRICS) {
        if (m.key === 'kilo') continue;
        const v = numIn(g(`m-${m.key}`).value, 0, 300);
        g(`m-${m.key}`).classList.toggle('invalid', v === null);
        if (v === null) bad = bad || m.label;
        else if (v !== '') obj[m.key] = v;
      }
      if (bad) { showToast(`${bad}: geçerli bir sayı gir`); return false; }
      const notes = g('m-notes').value.trim();
      if (notes) obj.notes = notes;
      saveMeasurement(obj);
      showToast('✓ Kaydedildi');
    },
  });
}

export { METRIC_KEYS };

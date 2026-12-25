import { parseDate } from '../../domain/dates';

export interface Pt { date: string; v: number }

/** Çizgi grafik. Noktalar gerçek tarihe göre yerleşir (eşit aralıklı değil). */
const defFmt = (v: number) => Math.abs(v) >= 1000 ? Math.round(v).toLocaleString('tr-TR') : v.toFixed(1);

export function LineChart({ points, color, id, avg, fmt = defFmt }: { points: Pt[]; color: string; id: string; avg?: Pt[]; fmt?: (v: number) => string }) {
  const W = 320, H = 138, PL = 38, PR = 14, PT = 18, PB = 28;
  const cW = W - PL - PR, cH = H - PT - PB;
  const vals = points.map(p => p.v).concat((avg || []).map(p => p.v));
  const minV = Math.min(...vals), maxV = Math.max(...vals);
  const range = maxV - minV || 0.1;
  const t0 = parseDate(points[0].date).getTime(), t1 = parseDate(points[points.length - 1].date).getTime();
  const span = t1 - t0 || 1;
  const cx = (d: string) => PL + ((parseDate(d).getTime() - t0) / span) * cW;
  const cy = (v: number) => PT + (1 - (v - minV) / range) * cH;
  const pts = points.map(p => [cx(p.date), cy(p.v)]);
  const path = (ps: number[][]) => {
    let d = `M${ps[0][0].toFixed(1)},${ps[0][1].toFixed(1)}`;
    for (let i = 1; i < ps.length; i++) {
      const mx = (ps[i - 1][0] + ps[i][0]) / 2;
      d += ` C${mx.toFixed(1)},${ps[i - 1][1].toFixed(1)} ${mx.toFixed(1)},${ps[i][1].toFixed(1)} ${ps[i][0].toFixed(1)},${ps[i][1].toFixed(1)}`;
    }
    return d;
  };
  const pathD = path(pts);
  const areaD = `${pathD} L${pts[pts.length - 1][0].toFixed(1)},${(PT + cH).toFixed(1)} L${pts[0][0].toFixed(1)},${(PT + cH).toFixed(1)} Z`;
  // Tarih etiketleri: üst üste binmesin
  let lastX = -99;
  const label = 'rgba(240,240,248,.35)';
  return (
    <svg viewBox={`0 0 ${W} ${H}`} style={{ width: '100%', height: 'auto', display: 'block' }} role="img"
      aria-label={`Grafik: ${points.length} kayıt, ${fmt(minV)} ile ${fmt(maxV)} arası`}>
      <defs>
        <linearGradient id={`g_${id}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color={color} stop-opacity=".25" />
          <stop offset="100%" stop-color={color} stop-opacity=".02" />
        </linearGradient>
      </defs>
      <line x1={PL} y1={PT} x2={PL} y2={PT + cH} stroke="rgba(255,255,255,.06)" stroke-width="1" />
      <line x1={PL} y1={PT + cH} x2={PL + cW} y2={PT + cH} stroke="rgba(255,255,255,.06)" stroke-width="1" />
      <line x1={PL} y1={PT + cH / 2} x2={PL + cW} y2={PT + cH / 2} stroke="rgba(255,255,255,.04)" stroke-width="1" stroke-dasharray="3,4" />
      <path d={areaD} fill={`url(#g_${id})`} />
      <path d={pathD} fill="none" stroke={color} stroke-width="2" stroke-linecap="round" stroke-linejoin="round" opacity={avg ? 0.45 : 1} />
      {avg && avg.length > 1 && (
        <path d={path(avg.map(p => [cx(p.date), cy(p.v)]))} fill="none" stroke={color} stroke-width="2.5" stroke-linecap="round" />
      )}
      {pts.map(([x, y], i) => {
        const isLast = i === pts.length - 1;
        const showDate = isLast ? true : (x - lastX > 34 && pts[pts.length - 1][0] - x > 34);
        if (showDate) lastX = x;
        return (
          <g key={i}>
            <circle cx={x.toFixed(1)} cy={y.toFixed(1)} r={isLast ? 4 : 2.5} fill={color} opacity={isLast ? 1 : 0.7} />
            {showDate && <text x={x.toFixed(1)} y={H - 4} text-anchor={isLast ? 'end' : i === 0 ? 'start' : 'middle'} fill={label} font-size="8" font-family="DM Mono,monospace">{points[i].date.slice(5)}</text>}
            {isLast && <text x={x.toFixed(1)} y={(y - 8).toFixed(1)} text-anchor="end" fill={color} font-size="9" font-family="DM Mono,monospace" font-weight="500">{fmt(points[i].v)}</text>}
          </g>
        );
      })}
      {[[minV, PT + cH], [(minV + maxV) / 2, PT + cH / 2], [maxV, PT]].map(([v, yp], i) => (
        <text key={i} x={PL - 4} y={(yp + 3.5).toFixed(1)} text-anchor="end" fill={label} font-size="8" font-family="DM Mono,monospace">{fmt(v)}</text>
      ))}
    </svg>
  );
}

export function Spark({ values, color }: { values: number[]; color: string }) {
  if (values.length < 2) return <span style={{ color: 'var(--dim)', fontSize: '11px', fontFamily: "'DM Mono',monospace" }}>──</span>;
  const W = 48, H = 18;
  const min = Math.min(...values), max = Math.max(...values), r = max - min || 1;
  const pts = values.map((v, i) => [(i / (values.length - 1)) * (W - 2) + 1, H - 2 - ((v - min) / r) * (H - 5)]);
  return (
    <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ display: 'block' }} aria-hidden="true">
      <path d={'M' + pts.map(p => `${p[0].toFixed(1)},${p[1].toFixed(1)}`).join(' L')} fill="none" stroke={color} stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" />
    </svg>
  );
}

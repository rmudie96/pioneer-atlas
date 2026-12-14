import { useId, useState } from 'react';
import { historyLine } from './industrial-history';
import type { HistorySeries } from './industrial-history';
const number = (v: number) => Math.round(v).toLocaleString('en-GB');

export function HistoryChart({ series, compact = false, title, legend = true }: { series: HistorySeries[]; compact?: boolean; title: string; legend?: boolean }) {
  const id = useId();
  const [hover, setHover] = useState<number | null>(null);
  const years = [...new Set(series.flatMap(s => s.points.map(p => p[0])))].sort((a,b) => a-b);
  const values = series.flatMap(s => s.points.flatMap(p => p[1] === null ? [] : [p[1]]));
  if (!values.length) return <p>No observations are available for this selection.</p>;
  const first = years[0], last = years.at(-1)!;
  const maximum = Math.max(1, ...values);
  const magnitude = 10 ** Math.floor(Math.log10(maximum / 4));
  const step = Math.max(1,[1,2,2.5,5,10].map(n=>n*magnitude).find(n=>n>=maximum/4)!);
  const top = Math.ceil(maximum / step) * step;
  const width = compact ? 440 : 640, height = compact ? 260 : 300, bottom = height-38;
  const left = compact ? 72 : 66, right = width-24, plotWidth = right-left;
  const x = (n: number) => left+(n-first)/(last-first || 1)*plotWidth;
  const y = (n: number) => bottom-n/top*(bottom-20);
  const selectedYear = hover === null ? null : years.reduce((a,b) => Math.abs(b-hover)<Math.abs(a-hover)?b:a);
  return <div className={`history-chart ${compact ? 'history-chart-compact' : ''}`}>
    <svg viewBox={`0 0 ${width} ${height}`} role="img" aria-labelledby={id}
      onPointerLeave={() => setHover(null)}
      onPointerMove={compact ? undefined : e => { const b=e.currentTarget.getBoundingClientRect(); setHover(first+((e.clientX-b.left)/b.width*width-left)/plotWidth*(last-first)); }}>
      <title id={id}>{title}. Separate source series. Values available in the data table.</title>
      {Array.from({length:Math.round(top/step)+1},(_,i)=>i*step).map(v => <g key={v}><line x1={left} x2={right} y1={y(v)} y2={y(v)} className="history-grid"/><text x={left-10} y={y(v)+5} textAnchor="end">{number(v)}</text></g>)}
      {[first, ...[1990,2000,2010,2020].filter(n=>n>first+3&&n<last-(compact?6:3)), last].map(n => <text key={n} x={x(n)} y={height-10} textAnchor="middle">{n}</text>)}
      {series.map(s => <path key={s.label} d={historyLine(s.points,x,y)} fill="none" stroke={s.colour} strokeWidth="2.7" strokeDasharray={s.dashed ? '7 4' : undefined} />)}
      {selectedYear !== null && <line x1={x(selectedYear)} x2={x(selectedYear)} y1="15" y2={bottom} className="history-cursor"/>}
    </svg>
    {!compact && <div className="history-hover">{selectedYear === null ? 'Move across the chart for values, or open the data table below.' : <><strong>{selectedYear}</strong>{series.map(s => {const v=s.points.find(p=>p[0]===selectedYear)?.[1];return <span key={s.label}>{s.unit}: <b>{v == null ? 'No observation' : number(v)}</b></span>;})}</>}</div>}
    {legend && <div className="history-legend">{series.map(s=><span key={s.label}><i style={{borderColor:s.colour,borderTopStyle:s.dashed?'dashed':'solid'}}/>{s.label}</span>)}</div>}
  </div>;
}


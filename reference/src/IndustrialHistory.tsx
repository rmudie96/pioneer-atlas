import { useEffect, useId, useRef, useState } from 'react';
import type { Place } from './model';
import { historyCsv, historyLine, historySeries } from './industrial-history';
import type { HistoryData, HistorySeries } from './industrial-history';
import { Button, Icon } from './ui';
import './industrial-history.css';

const number = (v: number) => Math.round(v).toLocaleString('en-GB');

function HistoryChart({ series, compact = false, title, legend = true }: { series: HistorySeries[]; compact?: boolean; title: string; legend?: boolean }) {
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
  const height = compact ? 210 : 300, bottom = height-34;
  const x = (n: number) => 66+(n-first)/(last-first || 1)*540;
  const y = (n: number) => bottom-n/top*(bottom-20);
  const selectedYear = hover === null ? null : years.reduce((a,b) => Math.abs(b-hover)<Math.abs(a-hover)?b:a);
  return <div className={`history-chart ${compact ? 'history-chart-compact' : ''}`}>
    <svg viewBox={`0 0 640 ${height}`} role="img" aria-labelledby={id}
      onPointerLeave={() => setHover(null)}
      onPointerMove={compact ? undefined : e => { const b=e.currentTarget.getBoundingClientRect(); setHover(first+((e.clientX-b.left)/b.width*640-66)/540*(last-first)); }}>
      <title id={id}>{title}. Separate source series. Values available in the data table.</title>
      {Array.from({length:Math.round(top/step)+1},(_,i)=>i*step).map(v => <g key={v}><line x1="66" x2="606" y1={y(v)} y2={y(v)} className="history-grid"/><text x="57" y={y(v)+4} textAnchor="end">{number(v)}</text></g>)}
      {[first, ...[1990,2000,2010,2020].filter(n=>n>first+3&&n<last-3), last].map(n => <text key={n} x={x(n)} y={height-10} textAnchor="middle">{n}</text>)}
      {series.map(s => <path key={s.label} d={historyLine(s.points,x,y)} fill="none" stroke={s.colour} strokeWidth="2.7" strokeDasharray={s.dashed ? '7 4' : undefined} />)}
      {selectedYear !== null && <line x1={x(selectedYear)} x2={x(selectedYear)} y1="15" y2={bottom} className="history-cursor"/>}
    </svg>
    {!compact && <div className="history-hover">{selectedYear === null ? 'Move across the chart for values, or open the data table below.' : <><strong>{selectedYear}</strong>{series.map(s => {const v=s.points.find(p=>p[0]===selectedYear)?.[1];return <span key={s.label}>{s.unit}: <b>{v == null ? 'No observation' : number(v)}</b></span>;})}</>}</div>}
    {legend && <div className="history-legend">{series.map(s=><span key={s.label}><i style={{borderColor:s.colour,borderTopStyle:s.dashed?'dashed':'solid'}}/>{s.label}</span>)}</div>}
  </div>;
}

export function IndustrialHistory({ place }: { place: Place }) {
  const [data,setData] = useState<HistoryData | null>(null);
  const [error,setError] = useState(false), [attempt,setAttempt] = useState(0);
  const [selected,setSelected] = useState('');
  const [open,setOpen] = useState(false);
  const [measure,setMeasure] = useState<'employment' | 'businesses'>('employment');
  const [sector,setSector] = useState<'B' | 'C'>('C');
  const dialog = useRef<HTMLDialogElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const headingId=useId(), selectorId=useId();
  const detailHeading = useRef<HTMLHeadingElement>(null);
  const [councilQuery,setCouncilQuery] = useState('');
  useEffect(() => {
    const controller = new AbortController(); setData(null); setError(false);
    fetch(`./context/industrial-history/${place.code}.json`,{signal:controller.signal})
      .then(r=>{if(!r.ok) throw new Error(); return r.json();})
      .then((d:HistoryData)=>{if(d.ttwaCode!==place.code || !d.authorities?.length) throw new Error(); setData(d);setSelected('');})
      .catch(e=>{if(e.name!=='AbortError')setError(true);});
    return ()=>controller.abort();
  },[place.code,attempt]);
  useEffect(()=>{
    if(open && !dialog.current?.open) dialog.current?.showModal();
    if(!open && dialog.current?.open) dialog.current.close();
    if(!open) return;
    const before=document.body.style.overflow; document.body.style.overflow='hidden';
    return ()=>{document.body.style.overflow=before;};
  },[open]);
  const authority=data?.authorities.find(a=>a.code===selected) ?? data?.authorities[0];
  function close(){setOpen(false);trigger.current?.focus();}
  function choose(code:string){setSelected(code);dialog.current?.scrollTo({top:0});}
  useEffect(()=>{if(open)detailHeading.current?.focus({preventScroll:true});},[selected]);
  const overview = !selected;
  const authorities = [...(data?.authorities ?? [])].sort((a,b)=>a.name.localeCompare(b.name));
  const visibleAuthorities = authorities.filter(a=>a.name.toLocaleLowerCase().includes(councilQuery.trim().toLocaleLowerCase()));
  const series=authority ? historySeries(authority,measure,sector) : [];
  const industry=measure==='businesses'||sector==='C'?'Manufacturing':'Mining and quarrying';
  const chartTitle=`${industry} ${measure==='employment'?'employment':'business counts'} in ${authority?.name ?? ''}`;
  function download(){
    if(!data||!authority)return;
    const url=URL.createObjectURL(new Blob(['\uFEFF'+historyCsv(data,authority,measure,sector)],{type:'text/csv;charset=utf-8'}));
    const a=document.createElement('a');a.href=url;a.download=`PIONEER-history-${authority.code}-${measure}-${measure==='businesses'?'C':sector}.csv`;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
  }
  return <section className="industrial-history" aria-labelledby={`${headingId}-card`}>
    <span className="eyebrow">THE PLACE OVER TIME</span>
    <h2 id={`${headingId}-card`}>Industrial history</h2>
    <p>Explore how manufacturing employment and business activity have changed in the council areas around {place.name}.</p>
    {!data ? <div role="status"><p>{error?'Industrial history could not load.':'Loading industrial history.'}</p>{error&&<Button className="button-outline" onClick={()=>setAttempt(a=>a+1)}>Try again</Button>}</div> : authority && <>
      <p className="history-preview-label"><strong>{data.authorities.length} council-area histories</strong><span>Manufacturing, mining and business activity over time</span></p>
      <p className="history-council-names">{authorities.slice(0,10).map(a=>a.name).join(' · ')}{authorities.length>10?` · and ${authorities.length-10} more`:''}</p>
      <p className="history-caption">Explore every overlapping council area together, then select an area for its full chart and data.</p>
      <button ref={trigger} type="button" className="button button-outline history-open" onClick={()=>{setSelected('');setCouncilQuery('');setOpen(true);}}>Explore industrial history <Icon name="arrow" size={16}/></button>
    </>}
    <dialog ref={dialog} className="history-dialog" aria-labelledby={headingId} onClose={close} onCancel={e=>{e.preventDefault();close();}} onClick={e=>{if(e.target===dialog.current)close();}}>
      {data&&authority&&<div className="history-dialog-body">
        <div className="history-dialog-heading"><div><span className="eyebrow">PIONEER / {place.name}</span><h2 id={headingId}>Industrial history</h2></div><Button className="button-outline" onClick={close} aria-label="Close industrial history">Close <Icon name="close" size={16}/></Button></div>
        <p className="history-intro">Explore the council areas overlapping this local economy. These historical figures describe whole council areas, using 2016-based boundaries.</p>
        <div className="history-layout">
          <aside className="history-location">
            <label htmlFor={selectorId}>Historical council area</label>
            <select id={selectorId} value={selected} onChange={e=>choose(e.target.value)}><option value="">All {authorities.length} council areas</option>{authorities.map(a=><option key={a.code} value={a.code}>{a.name}{a.codes2016.length>1?' (grouped area)':''}</option>)}</select>
            <p>Select an area on the map or a chart to explore it in detail.</p>
            <svg className="history-locator" viewBox="0 0 620 380" role="group" aria-label={`Select a council area overlapping the ${place.name} TTWA`}>
              {data.authorities.map(a=><path key={a.code} d={a.path} className={overview || a.code===selected?'history-area selected':'history-area'} fillRule="evenodd" role="button" tabIndex={0} aria-label={`View ${a.name} industrial history`} aria-pressed={selected===a.code} onClick={()=>choose(a.code)} onKeyDown={e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();choose(a.code);}}}><title>{a.name}</title></path>)}
              <path d={data.ttwaPath} className="history-ttwa-halo" fillRule="evenodd"/>
              <path d={data.ttwaPath} className="history-ttwa" fillRule="evenodd"/>
            </svg>
            <div className="history-map-key"><span><i className="history-key-area"/>{overview?'Overlapping council areas':'Selected council area'}</span><span><i className="history-key-ttwa"/>{place.name} TTWA</span></div>
            <p className="history-geography-note">{!overview&&authority.codes2016.length>1?'This is a grouped council area in the supplied historical dataset. ':''}Each chart covers a whole council area, including any part outside this TTWA. These figures are not added together as a TTWA total.</p>
          </aside>
          <div className="history-detail">
            {!overview&&<Button className="button-outline history-back" onClick={()=>choose('')}>View all {authorities.length} council areas</Button>}
            <div className="history-controls"><div role="group" aria-label="Historical measure"><button type="button" aria-pressed={measure==='employment'} onClick={()=>setMeasure('employment')}>Employment</button><button type="button" aria-pressed={measure==='businesses'} onClick={()=>setMeasure('businesses')}>Businesses</button></div>
              {measure==='employment'&&<label>Industry<select value={sector} onChange={e=>setSector(e.target.value as 'B'|'C')}><option value="C">Manufacturing</option><option value="B">Mining and quarrying</option></select></label>}
            </div>
            <h3 ref={detailHeading} tabIndex={-1}>{overview?`${industry} ${measure==='employment'?'employment':'business counts'} across the ${place.name} area`:chartTitle}</h3>
            {overview ? <>
              <p className="history-overview-note">{authorities.length} separate council-area histories. Each chart has its own vertical scale. Select any chart to see full values and download its data.</p>
              <div className="history-legend">{series.map(s=><span key={s.label}><i style={{borderColor:s.colour,borderTopStyle:s.dashed?'dashed':'solid'}}/>{s.label}</span>)}</div>
              {authorities.length>12&&<label className="history-filter">Find a council area<input type="search" value={councilQuery} onChange={e=>setCouncilQuery(e.target.value)} placeholder="Council name"/></label>}
              <div className="history-overview-grid">{visibleAuthorities.map(a=><button type="button" key={a.code} className="history-overview-card" onClick={()=>choose(a.code)} aria-label={`View ${a.name} in detail`}>
                <strong>{a.name}</strong>{a.codes2016.length>1&&<span className="history-grouped">Grouped historical area</span>}
                <HistoryChart compact legend={false} title={`${industry} ${measure==='employment'?'employment':'business counts'} in ${a.name}`} series={historySeries(a,measure,sector)}/>
                <span className="history-card-link">View chart and data</span>
              </button>)}</div>
              {!visibleAuthorities.length&&<p>No council areas match this search.</p>}
            </> : <HistoryChart key={`${selected}-${measure}-${sector}`} title={chartTitle} series={series}/>}
            <p className="history-source-note">{measure==='employment'?'Historical workforce estimates and BRES employee counts use different methods. Both are shown for 2015–2018 so their overlap is visible. These are job counts, not PIONEER’s potential full-time equivalent jobs.':'The older series counts VAT-registered manufacturing enterprises. The newer series counts manufacturing business sites. Definitions and industry classifications differ. There is no 2009 observation. The gap is not a measure of business closures.'}</p>
            {!overview&&<div className="history-data-actions"><details><summary>View data table</summary><div className="history-table-scroll"><table><caption>{chartTitle}. Counts rounded to whole numbers for display.</caption><thead><tr><th scope="col">Year</th>{series.map(s=><th key={s.label} scope="col">{s.label}</th>)}</tr></thead><tbody>{[...new Set(series.flatMap(s=>s.points.map(p=>p[0])))].sort((a,b)=>a-b).map(year=><tr key={year}><th scope="row">{year}</th>{series.map(s=>{const v=s.points.find(p=>p[0]===year)?.[1];return <td key={s.label}>{v==null?'No observation':number(v)}</td>;})}</tr>)}</tbody></table></div></details><Button className="button-outline" onClick={download}>Download chart data</Button></div>}
          </div>
        </div>
        <details className="history-method"><summary>Sources and geographical matching</summary><p>Commissioned industrial-change analysis supplied to ICON, December 2026. Historical council areas are matched by geographical overlap with PIONEER’s 2011 Travel to Work Areas. Very small boundary slivers are excluded. Figures are retained for whole council areas and are never apportioned to TTWAs. Historical employment covers manufacturing and mining only. Business history covers manufacturing only.</p>
          <p>Matching uses the original boundaries in British National Grid. Intersections no larger than 0.01 km² or 0.1% of the smaller area, whichever is larger, are treated as boundary slivers. The overview shows every retained overlapping council area separately. No single council is used to represent the TTWA, and the figures are not combined into a TTWA estimate.</p>
          <ul><li><a href="https://papers.ssrn.com/sol3/papers.cfm?abstract_id=3742808" target="_blank" rel="noreferrer">Historical workforce estimates, 1981–2018 (Calvert Jump)</a></li><li><a href="https://www.nomisweb.co.uk/datasets/newbres6pub" target="_blank" rel="noreferrer">BRES employee counts, 2015–2024 (Nomis)</a></li><li><a href="https://www.data.gov.uk/dataset/ffd1e7c8-90ff-4824-969b-6443c9b08476/vat_registered_businesses" target="_blank" rel="noreferrer">VAT-registered enterprise stocks, 1994–2008</a></li><li><a href="https://www.nomisweb.co.uk/datasets/idbrlu" target="_blank" rel="noreferrer">Business local units, 2010–2026 (Nomis)</a></li></ul>
        </details>
        <Button className="button-outline" onClick={close}>Return to PIONEER opportunities <Icon name="arrow" size={16}/></Button>
      </div>}
    </dialog>
  </section>;
}

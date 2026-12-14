import { useEffect, useMemo, useState } from 'react';
import type { HistoryData } from './industrial-history';
import { historyCsv, historySeries } from './industrial-history';
import { HistoryChart } from './HistoryChart';
import { HistoryMap } from './HistoryMap';
import { colour, councilAreas, localAreas, mapCsv, mapValue, observation, percentColours, sectors, sourceInfo, sourceForGeography, sourceYears } from './history-explorer';
import type { LocalData, Metric, Sector, Source } from './history-explorer';
import { Icon } from './ui';
const n=(v:number|null)=>v===null?'Not available':Math.round(v).toLocaleString('en-GB');
const signed=(v:number)=>`${v>0?'+':''}${n(v)}`;
function download(text:string,name:string){const url=URL.createObjectURL(new Blob(['\uFEFF'+text],{type:'text/csv;charset=utf-8'}));const a=document.createElement('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}

export function HistoryExplorer({data,onClose}:{data:HistoryData;onClose:()=>void}) {
 const [geo,setGeo]=useState<'councils'|'local'>('councils');
 const [source,setSource]=useState<Source>('historical'),[sector,setSector]=useState<Sector>('C'),[metric,setMetric]=useState<Metric>('percent');
 const [start,setStart]=useState(1981),[end,setEnd]=useState(2018),[selected,setSelected]=useState(data.defaultAuthority);
 const [local,setLocal]=useState<LocalData|null>(null),[failed,setFailed]=useState(false),[attempt,setAttempt]=useState(0),[query,setQuery]=useState('');
 useEffect(()=>{if(geo!=='local'||local)return;const c=new AbortController();setFailed(false);fetch(`./context/industrial-history/local-areas/${data.ttwaCode}.json`,{signal:c.signal}).then(r=>{if(!r.ok)throw Error();return r.json();}).then((d:LocalData)=>{if(d.ttwaCode!==data.ttwaCode||!d.areas.length)throw Error();setLocal(d);}).catch(e=>{if(e.name!=='AbortError')setFailed(true);});return()=>c.abort();},[geo,local,attempt,data.ttwaCode]);
 const areas=useMemo(()=>geo==='councils'?councilAreas(data,source,sector):local?localAreas(local,source,sector):[],[data,local,geo,source,sector]);
 const years=useMemo(()=>[...new Set(areas.flatMap(a=>a.points.map(p=>p[0])))].sort((a,b)=>a-b),[areas]);
 const area=areas.find(a=>a.code===selected);
 const maximum=useMemo(()=>Math.max(1,...areas.flatMap(a=>a.points.map(p=>p[1]??0))),[areas]);
 function changeSource(s:Source){setSource(s);const range=sourceYears[s];setStart(range[0]);setEnd(range[1]);if(geo==='councils'&&(s==='vat'||s==='sites'))setSector('C');}
 function changeGeo(g:'councils'|'local'){if(g===geo)return;setGeo(g);setQuery('');setSelected(g==='councils'?data.defaultAuthority:'');changeSource(sourceForGeography(source,g));if(g==='councils'&&(sector!=='B'||source==='vat'||source==='sites'))setSector('C');}
 const sources:Source[]=geo==='local'?['bres','sites']:['historical','bres','vat','sites'];
 const allowedSectors:Sector[]=geo==='local'?['A','B','C','D','E']:source==='historical'||source==='bres'?['B','C']:['C'];
 const measure=source==='historical'||source==='bres'?'employment':'businesses';
 const authority=geo==='councils'?data.authorities.find(a=>a.code===selected):undefined;
 const trend=authority?historySeries(authority,measure,sector==='B'?'B':'C'):area?[{label:sourceInfo[source].label,unit:sourceInfo[source].unit,points:area.points,colour:'#17674f'}]:[];
 const trendYears=[...new Set(trend.flatMap(s=>s.points.map(p=>p[0])))].sort((a,b)=>a-b);
 const from=area?observation(area,start):null,to=area?observation(area,end):null;
 const delta=area?mapValue(area,start,end,'change'):null,percent=area?mapValue(area,start,end,'percent'):null;
 const summary=metric==='value'?`${sourceInfo[source].short} in ${end}`:`${metric==='percent'?'Percentage change':'Change in '+sourceInfo[source].short.toLowerCase()}, ${start}-${end}`;
 const results=areas.filter(a=>a.name.toLowerCase().includes(query.toLowerCase())||a.code.toLowerCase().includes(query.toLowerCase())).sort((a,b)=>(mapValue(a,start,end,metric)??Infinity)-(mapValue(b,start,end,metric)??Infinity)||a.name.localeCompare(b.name));
 const format=(value:number|null)=>value===null?'-':metric==='percent'?`${value>0?'+':''}${value.toFixed(1)}%`:metric==='change'?signed(value):n(value);
 const excluded=areas.filter(a=>mapValue(a,start,end,metric)===null).length;
 return <div className="hx-explorer">
  <header className="hx-header"><div><span className="eyebrow">PIONEER / {data.ttwaName}</span><h2>Industrial history</h2><p>Explore how industry has changed across this local economy.</p></div><button className="button button-outline" onClick={onClose} aria-label="Close industrial history">Close <Icon name="close" size={16}/></button></header>
  <div className="hx-toolbar">
   <div className="hx-geography" role="group" aria-label="Map geography"><button aria-pressed={geo==='councils'} onClick={()=>changeGeo('councils')}>Council areas<span>{measure==='employment'?'1981-2024':'1994-2026'}</span></button><button aria-pressed={geo==='local'} onClick={()=>changeGeo('local')}>Local areas<span>{measure==='employment'?'2015-2024':'2010-2026'} � MSOAs</span></button></div>
   <label>Industry<select value={sector} onChange={e=>setSector(e.target.value as Sector)}>{allowedSectors.map(s=><option key={s} value={s}>{sectors[s]}</option>)}</select></label>
   <label>Map source & period<select value={source} onChange={e=>changeSource(e.target.value as Source)}>{sources.map(s=><option key={s} value={s}>{sourceInfo[s].label}</option>)}</select></label>
  </div>
  {geo==='local'&&<div className="hx-coverage"><p>Local-area {measure==='employment'?'employment data start in 2015':'business-site data start in 2010'}. Earlier observations are available for council areas.</p><button type="button" className="button button-outline" onClick={()=>changeGeo('councils')}>View history from {measure==='employment'?'1981':'1994'}</button></div>}
  {geo==='local'&&!local?<div className="hx-loading" role="status">{failed?<><p>Local-area data could not load.</p><button className="button" onClick={()=>setAttempt(a=>a+1)}>Try again</button></>:<p>Loading local-area map.</p>}</div>:<>
  <div className="hx-workspace"><main className="hx-map-panel">
   <div className="hx-map-heading"><div><span className="eyebrow">{sectors[sector]}</span><h3>{summary}</h3></div><div className="hx-metrics" role="group" aria-label="Map measure">{([['percent','% change'],['change','Number gained/lost'],['value','Total']] as [Metric,string][]).map(([v,label])=><button key={v} aria-pressed={metric===v} onClick={()=>{setMetric(v);if(v!=='value'&&end<=start){setStart(years[0]);setEnd(years.at(-1)!);}}}>{label}</button>)}</div></div>
   <HistoryMap key={geo} areas={areas} outline={geo==='local'?local!.ttwaPath:data.ttwaPath} start={start} end={end} metric={metric} selected={selected} onSelect={setSelected}/>
   <div className="hx-legend">{metric==='percent'?percentColours.map((c,i)=><span key={c}><i style={{background:c}}/>{['= -50%','-50 to -25%','-25 to -5%','-5 to +5%','+5 to +25%','+25 to +50%','> +50%'][i]}</span>):<div className="hx-continuous-key"><span>{metric==='change'?signed(-maximum):'0'}</span><i style={{background:metric==='change'?'linear-gradient(90deg,#843f37,#e8e7df,#126453)':'linear-gradient(90deg,#edf1e9,#17674f)'}}/><span>{metric==='change'?signed(maximum):n(maximum)}</span></div>}<span><i style={{background:'#dce0df'}}/>No comparable data{excluded?` (${excluded})`:''}</span></div>
   <div className="hx-timeline">
    {metric!=='value'&&<label>Compare from<select aria-label="Start year" value={start} onChange={e=>setStart(+e.target.value)}>{years.filter(y=>y<end).map(y=><option key={y}>{y}</option>)}</select></label>}
    <div className="hx-slider"><div><span>{metric==='value'?'Year':'To year'}</span><strong>{end}</strong></div><input aria-label="Map year" type="range" min={metric==='value'?0:Math.max(1,years.indexOf(start)+1)} max={years.length-1} value={Math.max(0,years.indexOf(end))} onChange={e=>setEnd(years[+e.target.value])}/><div className="hx-slider-endpoints"><span>{metric==='value'?years[0]:years[years.indexOf(start)+1]}</span><span>{years.at(-1)}</span></div></div>
    <label>Selected year<select aria-label="End year" value={end} onChange={e=>{const next=+e.target.value;setEnd(next);if(next<=start)setStart(years[0]);}}>{years.filter(y=>metric==='value'||y>start).map(y=><option key={y}>{y}</option>)}</select></label>
   </div>
   <p className="hx-map-footnote"><span className="hx-boundary-key"/> Dashed outline: {data.ttwaName} TTWA. Colours describe whole {geo==='local'?'local':'council'} areas, including any part outside it.</p>
  </main><aside className="hx-inspector">
   {area?<><div className="hx-selected-label">SELECTED {geo==='local'?'LOCAL':'COUNCIL'} AREA</div><h3>{area.name}</h3>{area.note&&<p className="hx-quality">{area.note}</p>}
    <div className="hx-stat-row">{metric!=='value'&&<div><span>{start}</span><strong>{n(from)}</strong></div>}<div><span>{end}</span><strong>{n(to)}</strong></div></div><p className="hx-unit">{sourceInfo[source].unit} in {sectors[sector].toLowerCase()}</p>
    {metric!=='value'&&<div className="hx-change"><strong>{percent===null?'Percentage unavailable':`${percent>0?'+':''}${percent.toFixed(1)}%`}</strong><span>{delta!==null?`${signed(delta)} ${sourceInfo[source].unit}`:area.quality==='high_caution'?'Change withheld: boundary differences.':'Comparable observations are unavailable.'}</span>{from===0&&<small>Percentage change cannot be calculated from a zero starting count.</small>}</div>}
    <h4 className="hx-trend-title">{authority?'Full council history':'Local-area history'}, {trendYears[0]}-{trendYears.at(-1)}</h4>
    <HistoryChart compact title={`${sectors[sector]} in ${area.name}`} series={trend}/>
    {authority&&<p className="hx-trend-note">{measure==='employment'?'Historical workforce estimates and BRES employees use different methods. Both are shown in the 2015-2018 overlap.':'VAT enterprises and business sites are different measures. There is no 2009 observation.'} The map compares years within the selected source.</p>}
    <details className="hx-data-table"><summary>View all history figures</summary><div><table><thead><tr><th>Year</th>{trend.map(s=><th key={s.label}>{s.unit}</th>)}</tr></thead><tbody>{trendYears.map(y=><tr key={y}><th>{y}</th>{trend.map(s=><td key={s.label}>{n(s.points.find(p=>p[0]===y)?.[1]??null)}</td>)}</tr>)}</tbody></table></div></details>
    {authority&&<button className="button button-outline hx-history-download" onClick={()=>download(historyCsv(data,authority,measure,sector==='B'?'B':'C'),`PIONEER-history-${authority.code}-${measure}-${sector}.csv`)}>Download full history <Icon name="arrow" size={14}/></button>}
   </>:<div className="hx-selection-prompt"><span className="eyebrow">LOOK CLOSER</span><h3>Every area has a story.</h3><p>Select an area on the map to see its employment or business trend, with the figures behind the change.</p></div>}
   <div className="hx-area-browser"><div><h4>Explore {areas.length} areas</h4><span>Lowest to highest {metric==='value'?'count':'change'}</span></div><input type="search" aria-label="Find an area" placeholder="Search area names." value={query} onChange={e=>setQuery(e.target.value)}/><div className="hx-area-results">{results.map(a=><button key={a.code} aria-pressed={selected===a.code} onClick={()=>setSelected(a.code)}><span><i style={{background:colour(mapValue(a,start,end,metric),metric,maximum)}}/>{a.name}</span><strong>{format(mapValue(a,start,end,metric))}</strong></button>)}{!results.length&&<p>No matching areas.</p>}</div></div>
  </aside></div>
  <footer className="hx-footer"><p>{sourceInfo[source].label}. {source==='bres'?'Jobs located in each area, not employment among residents.':source==='historical'?'Estimated workforce jobs.':source==='sites'?'Business sites, not individual companies or closures.':'VAT-registered enterprises, not business sites.'} Comparisons stay within this source.</p><button className="button button-outline" onClick={()=>download(mapCsv(areas,data.ttwaCode,source,sector,start,end,metric),`PIONEER-history-map-${data.ttwaCode}-${source}-${sector}-${start}-${end}.csv`)}>Download map data <Icon name="arrow" size={14}/></button></footer>
  </>}
  <details className="hx-method"><summary>About the data and boundaries</summary><p>Commissioned industrial-change analysis supplied to ICON, December 2026. Council histories use 2016-based comparison areas. Local areas use the analyst's harmonised MSOAs, preserving combinations needed to compare changing boundaries. Some do not correspond to a single current MSOA. All counts remain whole-area figures and are never allocated to the TTWA. Small boundary slivers are excluded.</p><p>Historical workforce estimates and modern BRES employee counts use different methods, as do VAT enterprises and modern business local units. Select a series to explore change within it. Missing values remain missing. Percentage change is unavailable where the starting count is zero. Local areas flagged for substantial boundary differences show counts but no mapped change. Small rounded counts can produce large percentage changes, so check the underlying numbers.</p><p>Map colours use fixed percentage bands. Count and numerical-change scales stay fixed within the selected geography, source and industry as the year changes. These historical data do not alter PIONEER's export opportunities or potential FTE estimates.</p><ul><li><a href="https://papers.ssrn.com/sol3/papers.cfm?abstract_id=3742808" target="_blank" rel="noreferrer">Historical workforce estimates (Calvert Jump)</a></li><li><a href="https://www.nomisweb.co.uk/datasets/newbres6pub" target="_blank" rel="noreferrer">BRES employees (Nomis)</a></li><li><a href="https://www.nomisweb.co.uk/datasets/idbrlu" target="_blank" rel="noreferrer">Business local units (Nomis)</a></li><li><a href="https://www.data.gov.uk/dataset/ffd1e7c8-90ff-4824-969b-6443c9b08476/vat_registered_businesses" target="_blank" rel="noreferrer">VAT-registered enterprises</a></li></ul></details>
 </div>;
}

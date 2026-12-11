import { useRef, useState } from 'react';
import type { MapArea, Metric } from './history-explorer';
import { colour, mapValue } from './history-explorer';

export function HistoryMap({areas,outline,start,end,metric,selected,onSelect,compact=false}:{areas:MapArea[];outline:string;start:number;end:number;metric:Metric;selected?:string;onSelect?:(code:string)=>void;compact?:boolean}) {
 const [zoom,setZoom]=useState(1),[pan,setPan]=useState([0,0]);
 const drag=useRef<{x:number;y:number;px:number;py:number;moved:boolean}|null>(null);
 const [hover,setHover]=useState('');
 const maximum=Math.max(1,...areas.flatMap(a=>a.points.map(p=>p[1]??0)));
 const displayed=areas.find(a=>a.code===hover);
 const format=(v:number|null)=>v===null?'No comparable value':metric==='percent'?`${v>0?'+':''}${v.toFixed(1)}%`:`${metric==='change'&&v>0?'+':''}${Math.round(v).toLocaleString('en-GB')}`;
 return <div className={`hx-map ${compact?'hx-map-compact':''}`}>
  <svg viewBox="0 0 620 380" role={compact?'img':'group'} aria-label={compact?'Industrial employment change map':'Industrial change map. Select an area to see its history.'}
   onPointerDown={compact?undefined:e=>{if(e.button!==0)return;drag.current={x:e.clientX,y:e.clientY,px:pan[0],py:pan[1],moved:false};}}
   onPointerMove={compact?undefined:e=>{const d=drag.current;if(!d)return;const scale=620/e.currentTarget.getBoundingClientRect().width;if(Math.abs(e.clientX-d.x)+Math.abs(e.clientY-d.y)>5)d.moved=true;if(d.moved){e.currentTarget.setPointerCapture(e.pointerId);setPan([d.px+(e.clientX-d.x)*scale,d.py+(e.clientY-d.y)*scale]);}}}
   onPointerUp={compact?undefined:()=>{setTimeout(()=>{drag.current=null;},0);}}
   onPointerCancel={()=>{drag.current=null;}} onPointerLeave={()=>setHover('')}>
   <g transform={`translate(${310+pan[0]} ${190+pan[1]}) scale(${zoom}) translate(-310 -190)`}>
    {areas.map(a=><path key={a.code} d={a.path} fill={colour(mapValue(a,start,end,metric),metric,maximum)} fillRule="evenodd" stroke={a.code===selected?'#172f37':'#fff'} strokeWidth={a.code===selected?2.4:0.6} vectorEffect="non-scaling-stroke" role={compact?undefined:'button'} tabIndex={compact?undefined:0} aria-label={`${a.name}: ${format(mapValue(a,start,end,metric))}`} aria-pressed={compact?undefined:a.code===selected}
     onPointerEnter={()=>setHover(a.code)} onFocus={()=>setHover(a.code)} onBlur={()=>setHover('')}
     onClick={()=>{if(!drag.current?.moved)onSelect?.(a.code);}} onKeyDown={e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();onSelect?.(a.code);}}}><title>{a.name}: {format(mapValue(a,start,end,metric))}</title></path>)}
    <path d={outline} fill="none" stroke="#fff" strokeWidth="4" vectorEffect="non-scaling-stroke" pointerEvents="none"/>
    <path d={outline} fill="none" stroke="#273c46" strokeWidth="1.8" strokeDasharray="5 3" vectorEffect="non-scaling-stroke" pointerEvents="none"/>
   </g>
  </svg>
  {!compact&&<><div className="hx-map-tools" aria-label="Map zoom"><button type="button" aria-label="Zoom in history map" disabled={zoom>=5} onClick={()=>setZoom(z=>Math.min(5,z*1.4))}>+</button><button type="button" aria-label="Zoom out history map" disabled={zoom<=1} onClick={()=>{setZoom(z=>Math.max(1,z/1.4));setPan([0,0]);}}>−</button><button type="button" onClick={()=>{setZoom(1);setPan([0,0]);}}>Reset</button></div><div className="hx-map-hover" aria-live="polite">{displayed?<><strong>{displayed.name}</strong><span>{format(mapValue(displayed,start,end,metric))}</span></>:<>Select an area · Drag to pan · Use + to zoom</>}</div></>}
 </div>;
}

import { useEffect, useId, useRef, useState } from 'react';
import type { Place } from './model';
import type { HistoryData } from './industrial-history';
import { Button, Icon } from './ui';
import { HistoryMap } from './HistoryMap';
import { HistoryExplorer } from './HistoryExplorer';
import { councilAreas } from './history-explorer';
import './industrial-history.css';

export function IndustrialHistory({place}:{place:Place}) {
 const [data,setData]=useState<HistoryData|null>(null),[error,setError]=useState(false),[attempt,setAttempt]=useState(0),[open,setOpen]=useState(false);
 const dialog=useRef<HTMLDialogElement>(null),trigger=useRef<HTMLButtonElement>(null),id=useId();
 useEffect(()=>{const c=new AbortController();setData(null);setError(false);fetch(`./context/industrial-history/${place.code}.json`,{signal:c.signal}).then(r=>{if(!r.ok)throw Error();return r.json();}).then((d:HistoryData)=>{if(d.ttwaCode!==place.code||!d.authorities.length)throw Error();setData(d);}).catch(e=>{if(e.name!=='AbortError')setError(true);});return()=>c.abort();},[place.code,attempt]);
 useEffect(()=>{if(open&&!dialog.current?.open)dialog.current?.showModal();if(!open&&dialog.current?.open)dialog.current.close();if(!open)return;const prev=document.body.style.overflow;document.body.style.overflow='hidden';return()=>{document.body.style.overflow=prev;};},[open]);
 function close(){setOpen(false);trigger.current?.focus();}
 return <section className="industrial-history" aria-labelledby={id}>
  <span className="eyebrow">THE PLACE OVER TIME</span><h2 id={id}>Industrial history</h2>
  <p>Where industry has grown. Where it has declined. Explore the changing industrial landscape around {place.name}.</p>
  {data?<><div className="hx-preview"><HistoryMap compact areas={councilAreas(data,'historical','C')} outline={data.ttwaPath} start={1981} end={2018} metric="percent"/><div className="hx-preview-caption"><strong>Manufacturing employment</strong><span>Change, 1981–2018 · council areas</span><div><i className="hx-loss"/>Decline <i className="hx-gain"/>Growth</div></div></div>
  <button ref={trigger} type="button" className="button button-outline history-open" onClick={()=>setOpen(true)}>Explore industrial history <Icon name="arrow" size={16}/></button><p className="history-caption">Interactive maps, timelines and local-area data.</p></>:<div role="status"><p>{error?'Industrial history could not load.':'Loading industrial history.'}</p>{error&&<Button onClick={()=>setAttempt(a=>a+1)}>Try again</Button>}</div>}
  <dialog ref={dialog} className="history-dialog hx-dialog" aria-label={`${place.name} industrial history explorer`} onCancel={e=>{e.preventDefault();close();}} onClose={close} onClick={e=>{if(e.target===dialog.current)close();}}>{open&&data&&<HistoryExplorer key={place.code} data={data} onClose={close}/>}</dialog>
 </section>;
}

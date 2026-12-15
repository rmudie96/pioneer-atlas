import { useEffect, useRef, useState } from "react";
import type { Dataset, Route } from "./model";
import { Button, Icon } from "./ui";
import { defaultScope, workbook, type Model, type Trade } from "./downloads";
import "./downloads.css";

async function load<T>(name:string, signal:AbortSignal):Promise<T> {
  const response=await fetch("./context/pioneer-"+name+".bin",{signal});
  if(!response.ok || !response.body) throw Error("Source unavailable");
  return new Response(response.body.pipeThrough(new DecompressionStream("gzip"))).json();
}

function save(blob:Blob, name:string) {
  const link=document.createElement("a");
  link.href=URL.createObjectURL(blob);
  link.download=name;
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(()=>URL.revokeObjectURL(link.href),60000);
}

export function DownloadDialog({data,route,onClose}:{
  data:Dataset;route:Route;onClose:()=>void;
}) {
  const dialog=useRef<HTMLDialogElement>(null);
  const controller=useRef<AbortController|null>(null);
  const {selected,label,initial}=defaultScope(data,route);
  const [scope,setScope]=useState(initial);
  const [busy,setBusy]=useState("");
  const [error,setError]=useState(false);
  const places=scope==="england"?data.places:scope==="selection"?selected:data.places.filter(p=>p.code===scope);

  useEffect(()=>{
    const el=dialog.current!;
    el.showModal();
    const previous=document.body.style.overflow;
    document.body.style.overflow="hidden";
    return ()=>{controller.current?.abort();el.close();document.body.style.overflow=previous;};
  },[]);

  async function download(mode:"Basic"|"Advanced") {
    const task=new AbortController();
    controller.current=task;
    setBusy(mode);
    setError(false);
    try {
      const [model,trade]=await Promise.all([
        load<Model>("sectors",task.signal),
        mode==="Advanced" ? load<Trade>("itc",task.signal) : undefined,
      ]);
      const file=await workbook(places,model,trade);
      if(task.signal.aborted) return;
      const name=scope==="england"?"England":places.length===1?places[0].name:"Selected areas";
      save(file,"PIONEER - "+name+" - "+mode+".xlsx");
    } catch {
      if(!task.signal.aborted) setError(true);
    } finally {
      if(!task.signal.aborted) setBusy("");
    }
  }
  return <dialog ref={dialog} className="download-dialog" aria-labelledby="download-title"
    onCancel={e=>{e.preventDefault();onClose();}} onClick={e=>{if(e.currentTarget===e.target)onClose();}}>
    <div className="dl-inner">
      <div className="dialog-heading">
        <h2 id="download-title">Download PIONEER data</h2>
        <Button aria-label="Close downloads" onClick={onClose}><Icon name="close"/></Button>
      </div>
      <label htmlFor="dl-area">Area</label>
      <select id="dl-area" disabled={!!busy} value={scope} onChange={e=>{setScope(e.target.value);setError(false);}}>
        {selected.length>0 && <option value="selection">{route.view==="compare"?"Current comparison":label}</option>}
        <option value="england">England</option>
        <optgroup label="Travel to Work Areas">
          {[...data.places].sort((a,b)=>a.name.localeCompare(b.name,"en-GB")).map(p=><option key={p.code} value={p.code}>{p.name}</option>)}
        </optgroup>
      </select>
      {scope==="selection" && <p className="dl-note">Includes {places.map(p=>p.name).join(", ")} in full.</p>}
      <p className="dl-intro">Direct jobs and annual export revenue by sector at one third, two thirds and full export potential.</p>
      <div className="dl-options">
        {(["Basic","Advanced"] as const).map(mode=>
          <button key={mode} disabled={!!busy} onClick={()=>download(mode)} aria-label={"Download "+mode+" Excel workbook"}>
            <span><strong>{mode}</strong><small>{mode==="Basic"?"One row per area and sector.":"Adds ITC estimates of UK exports and untapped potential by product and market."}</small></span>
            <span className="dl-format">{busy===mode?"Preparing…":"Excel"} <Icon name="download" size={18}/></span>
          </button>)}
      </div>
      <p className="dl-note">Jobs and revenue uplifts apply to the whole sector. ITC figures are UK-wide.</p>
      {error && <p role="alert">Unable to prepare the workbook. Please try again.</p>}
    </div>
  </dialog>;
}


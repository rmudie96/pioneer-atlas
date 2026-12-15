import { useEffect, useRef, useState } from "react";
import type { Dataset, Route } from "./model";
import { Button, Icon } from "./ui";
import { defaultScope, downloadFiles, tables, type Context, type Table } from "./downloads";
import { zipTables } from "./zip";
import employment from "../public/context/employment-base.json";
import need from "../public/context/neighbourhood-need.json";
import "./downloads.css";

async function geography(signal: AbortSignal): Promise<Context> {
  const response = await fetch(new URL("./download-context.bin", import.meta.url), {signal});
  if (!response.ok || !response.body) throw Error("Geography unavailable");
  return new Response(response.body.pipeThrough(new DecompressionStream("gzip"))).json();
}

function save(blob:Blob, name:string) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = name;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(()=>URL.revokeObjectURL(a.href),60000);
}

export function DownloadDialog({data,route,onClose,exportView}:{
  data:Dataset;route:Route;onClose:()=>void;exportView:()=>void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const controller = useRef<AbortController | null>(null);
  const context = useRef<Context | undefined>(undefined);
  const {selected,label,initial} = defaultScope(data,route);
  const [scope,setScope] = useState(initial);
  const [busy,setBusy] = useState(false);
  const [message,setMessage] = useState("");
  const places = scope === "england" ? data.places : scope === "selection" ? selected : data.places.filter(p=>p.code===scope);
  const codes = new Set(places.map(p=>p.code));
  const total = data.options.filter(o=>codes.has(o.ttwaCode)).length;
  const filename = "PIONEER-" + (scope === "selection" ? "selected-areas" : scope);
  useEffect(()=>{
    const el = dialog.current!;
    el.showModal();
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return ()=>{controller.current?.abort();el.close();document.body.style.overflow=previous;};
  },[]);
  async function download(only?:Table) {
    const task = new AbortController();
    controller.current = task;
    setBusy(true);
    setMessage("Preparing your download…");
    try {
      if (!only || ["councils","local","neighbourhoods"].includes(only))
        context.current ??= await geography(task.signal);
      if (task.signal.aborted) return;
      const files = downloadFiles(data,places,employment.totals,need,context.current,only);
      const blob = only ? new Blob([files[only+".csv"]],{type:"text/csv;charset=utf-8"}) : await zipTables(files);
      if (task.signal.aborted) return;
      save(blob,filename+(only ? "-"+only+".csv" : ".zip"));
      setMessage("Download started. Check your browser’s downloads.");
    } catch {
      if(!task.signal.aborted) setMessage("Unable to prepare the file. Check your connection and try again.");
    } finally {if (!task.signal.aborted) setBusy(false);}
  }
  return <dialog ref={dialog} className="download-dialog" aria-labelledby="download-title"
    onCancel={e=>{e.preventDefault();onClose();}} onClick={e=>{if(e.currentTarget===e.target) onClose();}}>
    <div className="dl-inner">
      <div className="dialog-heading">
        <h2 id="download-title">Download the data</h2>
        <Button aria-label="Close downloads" onClick={onClose}><Icon name="close"/></Button>
      </div>
      <label htmlFor="dl-area">Choose an area</label>
      <select id="dl-area" disabled={busy} value={scope} onChange={e=>{setScope(e.target.value);setMessage("");}}>
        {selected.length>0 && <option value="selection">{route.view==="compare" ? "Current comparison" : label}</option>}
        <option value="england">England · All areas</option>
        <optgroup label="Travel to Work Areas">
          {[...data.places].sort((a,b)=>a.name.localeCompare(b.name)).map(p=><option key={p.code} value={p.code}>{p.name}</option>)}
        </optgroup>
      </select>
      <p className="dl-scope">{places.length===1 ? "1 Travel to Work Area" : places.length+" Travel to Work Areas"} · {total.toLocaleString("en-GB")} published industry {total===1?"estimate":"estimates"} · All three scenarios</p>
      {scope==="selection" && <p className="dl-note">Includes each overlapping local economy once in full ({places.map(p=>p.name).join(", ")}).</p>}
      <Button className="button-primary dl-all" disabled={busy} onClick={()=>download()}><Icon name="download"/>Download all tables (ZIP)</Button>
      <p className="dl-status" role="status">{message || "Includes Excel-compatible CSV files and a guide to the figures."}</p>
      <h3>Individual tables</h3>
      <div className="dl-tables">
        {(Object.keys(tables) as Table[]).map(key=>
          <button key={key} disabled={busy} onClick={()=>download(key)}>
            {tables[key]}<span>CSV <Icon name="download" size={16}/></span>
          </button>)}
      </div>
      <p className="dl-note">Place totals include all candidates. The industry tables cover published expansion candidates and all modelled diversification candidates, so their figures may not add up to the totals.</p>
      {scope === initial && <button className="inline-link" disabled={busy} onClick={exportView}>Download this page with current filters (JSON)</button>}
    </div>
  </dialog>;
}


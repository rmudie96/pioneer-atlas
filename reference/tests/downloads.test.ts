import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {gunzipSync} from "node:zlib";
import {defaultScope, downloadFiles, csv, tables} from "../src/downloads.ts";
import {readRoute, type Dataset} from "../src/model.ts";
import {applyRealisationScenarios} from "../src/realisation.ts";
import {zipTables} from "../src/zip.ts";

const read = (path:string) => JSON.parse(readFileSync(new URL("../public/"+path+".json",import.meta.url),"utf8"));
const ext = read("context/exploration-extension");
const data:Dataset = applyRealisationScenarios({
  places:read("data/ttwa-summary"), national:read("data/national-summary"), manifest:read("data/manifest"),
  boundaries:[], options:[...read("data/industry-options"),...ext.additionalDiversification],further:ext.further,
});
const jobs=read("context/employment-base").totals,need=read("context/neighbourhood-need");
const ctx=JSON.parse(gunzipSync(readFileSync(new URL("../src/download-context.bin",import.meta.url))).toString());
const nottingham = data.places.find(p=>p.name==="Nottingham")!;
test("Area scope ignores industry filters and deduplicates overlapping comparisons",()=>{
  const route=readRoute("?place=E30000249&industry=2651");
  assert.equal(defaultScope(data,route).initial,nottingham.code);
  const group={code:"one",name:"One",type:"Council",ttwas:[nottingham.code]};
  assert.equal(defaultScope(data,{...route,view:"compare",groups:[group,{...group,code:"two",ttwas:[nottingham.code,data.places[0].code]}]}).selected.length,2);
  assert.equal(defaultScope(data,readRoute("")).initial,"england");
});
test("All published areas and scenarios are covered",()=>{
  const all=downloadFiles(data,data.places,jobs,need,ctx);
  assert.equal(Object.keys(all).length,9);
  assert.equal(all["places.csv"].trim().split("\r\n").length,448);
  assert.equal(all["industries.csv"].trim().split("\r\n").length,3838*3+1);
  for(const p of data.places) {
    assert.ok(Number.isFinite(jobs[p.code]) && Number.isFinite(need[p.code]),p.code);
    assert.ok(ctx[p.code].local.length && ctx[p.code].neighbourhoods.length && ctx[p.code].councils.length);
  }
});
test("Place ZIP uses the realisation model, all history and no unrelated TTWAs",async()=>{
  const files=downloadFiles(data,[nottingham],jobs,need,ctx);
  assert.equal(Object.keys(files).length,Object.keys(tables).length+1);
  assert.equal(files["neighbourhoods.csv"].trim().split("\r\n").length,503);
  assert.equal(files["councils.csv"].trim().split("\r\n").length,55);
  assert.equal(files["local.csv"].trim().split("\r\n").length,1051);
  assert.match(files["councils.csv"],/51392\.615/);
  assert.match(files["places.csv"],/811\.418/);
  assert.doesNotMatch(files["industries.csv"],/E30000004/);
  assert.equal(files["evidence.csv"],downloadFiles(data,[nottingham],jobs,need,undefined,"evidence")["evidence.csv"]);
  const archive=await zipTables(files);
  assert.equal(new DataView(await archive.arrayBuffer()).getUint32(0,true),0x04034b50);
});
test("Protects Excel text, preserves missing values and numeric zero",()=>{
  assert.equal(csv([['A, "B"',null,0,"=SUM(A1)",-42]]),"\uFEFF\"A, \"\"B\"\"\",,0,'=SUM(A1),-42\r\n");
});

import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {gunzipSync} from "node:zlib";
import {defaultScope,sectorRows,tradeRows,workbook,type Model,type Trade} from "../src/downloads.ts";
import {readRoute,type Dataset,type Place} from "../src/model.ts";

const source=(file:string)=>readFileSync(new URL("../public/"+file,import.meta.url));
const places:Place[]=JSON.parse(source("data/ttwa-summary.json").toString());
const model:Model=JSON.parse(gunzipSync(source("context/pioneer-sectors.bin")).toString());
const trade:Trade=JSON.parse(gunzipSync(source("context/pioneer-itc.bin")).toString());
const ashford=places.find(p=>p.code==="E30000160")!;
test("Place selection ignores filters and deduplicates overlapping comparison areas",()=>{
  const data={places} as Dataset;
  assert.equal(defaultScope(data,readRoute("?place=E30000160&industry=2651")).initial,ashford.code);
  const group={code:"one",name:"One",type:"Council",ttwas:[ashford.code]};
  assert.equal(defaultScope(data,{...readRoute("?view=compare"),groups:[group,{...group,code:"two",ttwas:[ashford.code,places[0].code]}]}).selected.length,2);
  assert.equal(defaultScope(data,readRoute("")).initial,"england");
});
test("All 5,889 sectors reconcile to all 149 headline areas at source precision",()=>{
  const rows=Array.from(sectorRows(places,model));
  assert.equal(rows.length,5889);
  assert.equal(new Set(rows.map(r=>r[1]+"/"+r[2])).size,5889);
  for(const p of places){
    const items=Object.values(model.areas[p.code]);
    assert.equal(items.length,p.candidateOptions);
    assert.equal(items.filter(v=>v[0]==="Expansion").length,p.expansionOptions);
    assert.equal(items.filter(v=>v[0]==="Diversification").length,p.diversificationOptions);
    const {directFte,exports}=p.scenarios.transformational;
    [directFte.lower,directFte.upper,exports.lower,exports.upper].forEach((v,i)=>{
      const total=items.reduce((sum,row)=>sum+Number(row[i+1]),0);
      assert.ok(Math.abs(total-v)<(i<2?0.05001:0.000501),p.name);
    });
  }
});
test("Six uplift columns preserve the sector range at each share",()=>{
  const rows=Array.from(sectorRows([ashford],model));
  assert.equal(rows.length,35);
  assert.deepEqual(rows[0],["Ashford","E30000160","Computers and peripheral equipment","Diversification","67–80","134–160","201–241","13.94–16.73","27.88–33.45","41.82–50.18"]);
});
test("Only real product and market pairs, no repeated uplifts",()=>{
  const pairs=new Set<string>();
  for(const row of tradeRows(places,model,trade)){
    assert.equal(row.length,7);
    assert.ok(row.slice(0,4).every(Boolean));
    const [actual,potential,unrealised]=row.slice(4).map(Number);
    assert.ok(actual>=0 && unrealised>0 && Math.abs(potential-actual-unrealised)<0.00000101);
    pairs.add(row.join("/"));
  }
  assert.equal(pairs.size,149394);
  let n=0;
  for(const row of tradeRows([ashford],model,trade)){
    assert.equal(row.length,10);
    assert.equal(row[1],ashford.code);
    assert.ok(pairs.has([row[2],...row.slice(4)].join("/")));
    n++;
  }
  assert.equal(n,57809);
});
test("ITC product-market values are converted to UK millions once",()=>{
  assert.equal(trade.gbpPerUsd,0.74);
  const us=trade.countries.indexOf("United States of America");
  const row=trade.products["841112"][1].find(([index])=>index===us);
  assert.deepEqual(row?.slice(1),[1905266.93333333,4446145.33312227,2540878.39978893].map(v=>Math.round(v*740)));
  assert.equal(Object.values(trade.products).reduce((n,[,pairs])=>n+pairs.length,0),144178);
});
test("Workbook is a single Excel file",async()=>{
  const file=await workbook([ashford],model);
  assert.equal(file.type,"application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");
  assert.equal(new DataView(await file.arrayBuffer()).getUint32(0,true),0x04034b50);
});


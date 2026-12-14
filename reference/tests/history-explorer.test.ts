import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { mapValue, localAreas, councilAreas, mapCsv, sourceForGeography, sourceYears } from '../src/history-explorer.ts';
import { historySeries, historyCsv } from '../src/industrial-history.ts';
import type { MapArea, LocalData } from '../src/history-explorer.ts';
const area:MapArea={code:'A',name:'Example',path:'M0,0Z',points:[[2015,100],[2016,0],[2017,null],[2024,75]]};
test('Returning from local areas restores the longer council employment or business period',()=>{
 const employment=sourceForGeography(sourceForGeography('historical','local'),'councils');
 assert.equal(employment,'historical');assert.deepEqual(sourceYears[employment],[1981,2018]);
 const businesses=sourceForGeography(sourceForGeography('vat','local'),'councils');
 assert.equal(businesses,'vat');assert.deepEqual(sourceYears[businesses],[1994,2008]);
 assert.equal(sourceForGeography('bres','local'),'bres');assert.equal(sourceForGeography('sites','local'),'sites');
});
test('Full council history retains both sources, overlapping years and export observations',()=>{
 const data=JSON.parse(readFileSync(new URL('../public/context/industrial-history/E30000249.json',import.meta.url),'utf8'));
 const authority=data.authorities.find((a:{code:string})=>a.code===data.defaultAuthority);
 const employment=historySeries(authority,'employment','C');
 assert.equal(employment[0].points[0][0],1981);assert.equal(employment[1].points.at(-1)![0],2024);
 for(const year of [2015,2016,2017,2018])assert.ok(employment.every(s=>s.points.some(p=>p[0]===year)));
 const businesses=historySeries(authority,'businesses','C');
 assert.equal(businesses[0].points[0][0],1994);assert.equal(businesses[1].points.at(-1)![0],2026);
 assert.ok(businesses.every(s=>s.points.every(p=>p[0]!==2009)));
 const csv=historyCsv(data,authority,'employment','C');
 assert.equal(csv.split('\r\n').length,1+employment.reduce((sum,s)=>sum+s.points.length,0));
 assert.ok(csv.includes('"1981"'));assert.ok(csv.includes('"2024"'));
});
test('Map calculations preserve zero, missing data and boundary cautions',()=>{
 assert.equal(mapValue(area,2015,2024,'percent'),-25);assert.equal(mapValue(area,2015,2024,'change'),-25);
 assert.equal(mapValue(area,2016,2024,'percent'),null);assert.equal(mapValue(area,2016,2024,'change'),75);
 assert.equal(mapValue(area,2017,2024,'change'),null);assert.equal(mapValue(area,2015,2016,'value'),0);
 assert.equal(mapValue({...area,quality:'high_caution'},2015,2024,'percent'),null);
 assert.equal(mapValue({...area,quality:'high_caution'},2015,2024,'change'),null);
 assert.equal(mapValue({...area,quality:'high_caution'},2015,2024,'value'),75);
});
test('All local maps preserve shared whole-area observations across TTWA boundaries',()=>{
 const places=JSON.parse(readFileSync(new URL('../../data/ttwa-summary.json',import.meta.url),'utf8')) as {code:string}[];
 const seen=new Map<string,string>();let count=0;
 for(const p of places){const d=JSON.parse(readFileSync(new URL(`../public/context/industrial-history/local-areas/${p.code}.json`,import.meta.url),'utf8')) as LocalData;
 assert.equal(d.ttwaCode,p.code);assert.ok(d.areas.length);assert.ok(d.ttwaPath.startsWith('M'));
 for(const a of d.areas){count++;assert.ok(a.path.startsWith('M'));assert.ok(a.overlapShare>0&&a.overlapShare<=1.000001);assert.ok(a.codes.msoa2021.length);
 const content=JSON.stringify([a.employment,a.businesses]);if(seen.has(a.code))assert.equal(content,seen.get(a.code));seen.set(a.code,content);
 assert.deepEqual(a.employment.map(p=>p[0]),[2015,2016,2017,2018,2019,2020,2021,2022,2023,2024]);
 assert.equal(a.businesses[0][0],2010);assert.equal(a.businesses.at(-1)![0],2026);
 for(const [,v] of [...a.employment,...a.businesses])assert.ok(v===null||(v.length===5&&v.every(n=>n===null||(Number.isFinite(n)&&n>=0))));}
 const manufacturing=localAreas(d,'bres','C');assert.equal(manufacturing[0].points[0][1],d.areas[0].employment[0][1]?.[2]??null);
 }
 assert.equal(places.length,149);assert.equal(count,6991);
});
test('Council comparisons never splice historical and BRES sources; CSV preserves full counts',()=>{
 const d=JSON.parse(readFileSync(new URL('../public/context/industrial-history/E30000182.json',import.meta.url),'utf8'));
 const historical=councilAreas(d,'historical','C'),bres=councilAreas(d,'bres','C');
 assert.equal(historical[0].points.at(-1)![0],2018);assert.equal(bres[0].points[0][0],2015);
 const csv=mapCsv([area],'TTWA','bres','C',2015,2024,'percent');
 assert.ok(csv.includes('"100","75","percent","-25"'));
});

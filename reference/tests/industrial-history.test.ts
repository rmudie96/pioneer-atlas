import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { historyCsv, historyLine, historySeries } from '../src/industrial-history.ts';
import type { HistoryData } from '../src/industrial-history.ts';

const root = new URL('../public/context/industrial-history/', import.meta.url);
const read = (code: string): HistoryData => JSON.parse(readFileSync(new URL(`${code}.json`,root),'utf8'));
const places = JSON.parse(readFileSync(new URL('../../data/ttwa-summary.json',import.meta.url),'utf8')) as {code:string}[];

test('All 149 TTWAs have valid whole-authority history and a mapped default',()=>{
  assert.equal(places.length,149);
  const shared = new Map<string,string>();
  for(const {code} of places){
    const d=read(code);assert.equal(d.ttwaCode,code);assert.ok(d.ttwaPath.startsWith('M'));
    assert.ok(d.authorities.some(a=>a.code===d.defaultAuthority));
    assert.equal(new Set(d.authorities.map(a=>a.code)).size,d.authorities.length);
    for(const a of d.authorities){
      assert.ok(a.path.startsWith('M'));assert.ok(a.overlapKm2>0);assert.ok(a.codes2016.length);
      const values=JSON.stringify([a.employment,a.businesses]);
      if(shared.has(a.code))assert.equal(values,shared.get(a.code),'Same authority must not be allocated differently between TTWAs');
      shared.set(a.code,values);
      for(const sector of ['B','C'] as const) for(const s of historySeries(a,'employment',sector)){
        assert.ok(s.points.every(([year,v])=>Number.isInteger(year)&&(v===null||(Number.isFinite(v)&&v>=0))));
        assert.ok(s.points.some(([year])=>year===2015));assert.ok(s.points.some(([year])=>year===2018));
      }
      assert.equal(a.businesses.vat.at(-1)![0],2008);
      assert.equal(a.businesses.sites[0][0],2010);
      assert.ok(![...a.businesses.vat,...a.businesses.sites].some(([year])=>year===2009));
    }
  }
});

test('Sunderland and Burnley use their namesake councils and preserve commissioned observations',()=>{
  const b=read('E30000182');assert.equal(b.defaultAuthority,'E07000117');
  assert.deepEqual(new Set(b.authorities.map(a=>a.name)),new Set(['Burnley','Pendle']));
  const burnley=b.authorities.find(a=>a.code===b.defaultAuthority)!;
  assert.equal(burnley.employment.C.historical.find(([y])=>y===1981)![1],15186.886);
  assert.equal(burnley.employment.C.historical.find(([y])=>y===2018)![1],6770.24);
  assert.equal(burnley.employment.C.bres.find(([y])=>y===2018)![1],6525);
  assert.equal(burnley.employment.C.bres.find(([y])=>y===2024)![1],5785);
  const s=read('E30000275');assert.equal(s.defaultAuthority,'E08000024');
  assert.deepEqual(new Set(s.authorities.map(a=>a.name)),new Set(['Sunderland','County Durham','South Tyneside']));
});

test('Grouped historical authorities are retained rather than presented as a single current council',()=>{
  const york=read('E30000294').authorities.find(a=>a.code==='EDB02')!;
  assert.equal(york.codes2016.length,4);assert.match(york.name,/Harrogate Ryedale Selby York/);
});

test('Missing data break chart paths; real zeros remain visible',()=>{
  assert.equal(historyLine([[1981,10],[1982,null],[1983,0],[1984,5]],x=>x,y=>y),'M1981.00,10.00  M1983.00,0.00 L1984.00,5.00');
});

test('CSV retains raw precision, source units, geography and both overlap observations',()=>{
  const d=read('E30000182'),a=d.authorities.find(a=>a.code===d.defaultAuthority)!;
  const csv=historyCsv(d,a,'employment','C');
  assert.match(csv,/15186.886/);assert.match(csv,/Whole 2016-based council comparison area/);
  assert.match(csv,/Estimated workforce jobs/);assert.match(csv,/Employee jobs/);
  assert.equal(csv.split('\r\n').filter(l=>l.includes('"2018"')).length,2);
  const businesses=historyCsv(d,a,'businesses','B');
  assert.match(businesses,/VAT-registered enterprises/);assert.match(businesses,/Business local units/);
  assert.ok(!businesses.includes('Mining and quarrying'));
});

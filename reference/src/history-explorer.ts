import type { HistoryData, Observation } from './industrial-history';
export type Metric = 'percent' | 'change' | 'value';
export type Source = 'historical' | 'bres' | 'vat' | 'sites';
export type Geography = 'councils' | 'local';
export const sourceYears:Record<Source,[number,number]> = {historical:[1981,2018],bres:[2015,2024],vat:[1994,2008],sites:[2010,2026]};
export function sourceForGeography(source:Source,geography:Geography):Source {
 const businesses=source==='vat'||source==='sites';
 return geography==='councils'?(businesses?'vat':'historical'):(businesses?'sites':'bres');
}
export type Sector = 'A' | 'B' | 'C' | 'D' | 'E';
export type LocalArea = { code:string; name:string; path:string; quality:string; note:string; codes:Record<string,string[]>; overlapShare:number; employment:[number,(number|null)[]|null][]; businesses:[number,(number|null)[]|null][] };
export type LocalData = {ttwaCode:string;ttwaName:string;ttwaPath:string;areas:LocalArea[]};
export type MapArea = {code:string;name:string;path:string;points:Observation[];quality?:string;note?:string};
export const sectors: Record<Sector,string> = {A:'Agriculture, forestry & fishing',B:'Mining & quarrying',C:'Manufacturing',D:'Energy supply',E:'Water & waste management'};
export const sourceInfo:Record<Source,{label:string;unit:string;short:string}> = {
 historical:{label:'Historical workforce estimates � 1981-2018',unit:'estimated workforce jobs',short:'Historical jobs'},
 bres:{label:'BRES employees � 2015-2024',unit:'employee jobs',short:'Employees'},
 vat:{label:'VAT enterprises � 1994-2008',unit:'VAT-registered enterprises',short:'Enterprises'},
 sites:{label:'Business local units � 2010-2026',unit:'business sites',short:'Business sites'},
};
export function councilAreas(data:HistoryData,source:Source,sector:Sector):MapArea[]{
 return data.authorities.map(a=>({code:a.code,name:a.name,path:a.path,points:source==='vat'||source==='sites'?a.businesses[source]:a.employment[sector==='B'?'B':'C'][source==='historical'?'historical':'bres'],note:a.codes2016.length>1?'Grouped historical council area.':undefined}));
}
export function localAreas(data:LocalData,source:Source,sector:Sector):MapArea[]{
 const index=['A','B','C','D','E'].indexOf(sector);
 return data.areas.map(a=>({code:a.code,name:a.name,path:a.path,quality:a.quality,note:(a.quality==='high_caution'?'Boundary differences limit comparisons over time. ':a.quality==='harmonised'?'MSOAs combined to make a comparable area over time. ':'')+(a.overlapShare<.99?'This area extends beyond the TTWA. Whole-area counts are shown.':''),points:(source==='sites'?a.businesses:a.employment).map(([y,v])=>[y,v?.[index]??null])}));
}
export const observation=(a:MapArea,year:number)=>a.points.find(p=>p[0]===year)?.[1]??null;
export function mapValue(a:MapArea,start:number,end:number,metric:Metric):number|null {
 const to=observation(a,end),from=observation(a,start);
 if(to===null)return null;
 if(metric==='value')return to;
 if(from===null||a.quality==='high_caution')return null;
 if(metric==='change')return to-from;
 return from===0?null:100*(to-from)/from;
}
export const percentColours=['#843f37','#b86b54','#d6a68b','#e8e7df','#99c8bc','#4b9a89','#126453'];
export function colour(value:number|null,metric:Metric,maximum:number):string {
 if(value===null)return '#dce0df';
 if(metric==='percent')return percentColours[[ -50,-25,-5,5,25,50 ].filter(x=>value>x).length];
 if(metric==='change')return percentColours[value===0?3:Math.min(6,Math.max(0,3+Math.sign(value)*Math.ceil(Math.abs(value)/Math.max(maximum,1)*3)))];
 return ['#edf1e9','#c7dfd3','#8fc3b0','#509c84','#17674f'][Math.min(4,Math.floor(value/Math.max(maximum,1)*5))];
}
export function mapCsv(areas:MapArea[],ttwaCode:string,source:Source,sector:Sector,start:number,end:number,metric:Metric):string {
 const rows:(string|number)[][]=[['ttwa_context','area_code','area_name','source','sector','unit','start_year','end_year','start_value','end_value','metric','mapped_value','quality']];
 for(const a of areas)rows.push([ttwaCode,a.code,a.name,sourceInfo[source].label,sectors[sector],sourceInfo[source].unit,start,end,observation(a,start)??'',observation(a,end)??'',metric,mapValue(a,start,end,metric)??'',a.quality??'Council comparison area']);
 return rows.map(row=>row.map(v=>'"'+String(v).replaceAll('"','""')+'"').join(',')).join('\r\n');
}

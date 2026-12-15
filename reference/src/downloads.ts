import type { Dataset, Place, Route } from "./model.ts";
import { comparisonAreas, industryName } from "./exploration.ts";
import { writeWorkbook, type Sheet } from "./workbook.ts";

type Sector = [route:"Expansion"|"Diversification", jobsLow:number, jobsHigh:number, exportsLow:number, exportsHigh:number];
export type Model = {titles:Record<string,string>; areas:Record<string,Record<string,Sector>>};
export type Trade = {
  links:Record<string,string[]>;
  // Monetary values in whole pounds, in the same order as the source ITC fields.
  products:Record<string,[string,[country:number,exports:number,potential:number,unrealised:number][]]>;
  gbpPerUsd:number;
  countries:string[];
};

export function defaultScope(data: Dataset, route: Route) {
  const groups = route.view === "compare" ? comparisonAreas(data,route) : route.area ? [route.area] : [];
  const codes = new Set(groups.flatMap(g => g.ttwas));
  const selected = data.places.filter(p => codes.has(p.code));
  const label = groups.map(g => g.name).join(" / ");
  return {selected, label, initial: selected.length ? "selection" : route.place || "england"};
}

const formatters = [0,1,2].map(digits=>new Intl.NumberFormat("en-GB",{maximumFractionDigits:digits}));
function range(low:number, high:number, share:number, isMoney:boolean) {
  const formatter = formatters[isMoney ? 2 : low*share < 10 ? 1 : 0];
  const render = (value:number) => {
    const text = formatter.format(value*share);
    return text === "0" && value > 0 ? (isMoney ? "<0.01" : "<0.1") : text;
  };
  const a = render(low), b = render(high);
  return a === b ? a : a+"–"+b;
}

const columns = ["Area","TTWA code","Sector","Route"];
const shares = [1/3,2/3,1];
export function* sectorRows(places:Place[], model:Model) {
  for(const p of places) {
    const sectors = Object.entries(model.areas[p.code]);
    if(sectors.length!==p.candidateOptions) throw Error("Incomplete model for " + p.name);
    sectors.sort((a,b)=> b[1][1]-a[1][1]);
    for(const [sic,[route,lo,hi,exLo,exHi]] of sectors) {
      yield [p.name,p.code,industryName(model.titles[sic]),route,
        ...shares.map(f=>range(lo,hi,f,false)),...shares.map(f=>range(exLo,exHi,f,true))];
    }
  }
}

// UK trade evidence is attached by SIC. A market link has no separate local allocation.
export function* tradeRows(places:Place[], model:Model, trade:Trade) {
  const single = places.length===1 ? places[0] : undefined;
  const sics = new Set(places.flatMap(p=>Object.keys(model.areas[p.code])));
  const title = (sic:string)=>industryName(model.titles[sic]);
  for(const sic of [...sics].sort((a,b)=>title(a).localeCompare(title(b),"en-GB"))) {
    const prefix = single ? [single.name,single.code,title(sic),model.areas[single.code][sic][0]] : [title(sic)];
    for(const product of trade.links[sic]) {
      const [name,markets] = trade.products[product];
      for(const [market,current,potential,unrealised] of markets) {
        yield [...prefix,product,name,trade.countries[market],current/1e6,potential/1e6,unrealised/1e6];
      }
    }
  }
}

export function workbook(places:Place[], model:Model, trade?:Trade) {
  const sorted=[...places].sort((a,b)=>a.name.localeCompare(b.name,"en-GB"));
  const levels=["1/3","2/3","Full"];
  const sheets: Sheet[]=[{
    name:"Sector uplifts",
    columns:[...columns,...levels.map(s=>"Jobs uplift (FTE)\n"+s),...levels.map(s=>"Export uplift (£m)\n"+s)],
    widths:[23,15,43,20,21,21,21,23,23,23],
    rows:sectorRows(sorted,model),
    freeze:1, height:46, accent:4
  }];
  if(trade) {
    const local=places.length===1;
    sheets.push({
      name:"Products and markets",
      note:"ITC UK estimates at US$1 = \u00a3"+trade.gbpPerUsd+". Count each product code and market only once across sectors.",
      columns:[...(local?columns:["Sector"]),"Product code","Product","Potential market",
        "UK exports (\u00a3m)\n2020\u201324 weighted average","UK export potential (\u00a3m)\n2030","Unrealised UK potential (\u00a3m)\n2030"],
      widths:[...(local?[23,15,43,20]:[48]),18,60,32,32,31,35],
      rows:tradeRows(sorted,model,trade),freeze:0,height:44,accent:local?4:1
    });
  }
  return writeWorkbook(sheets);
}


import { SCENARIOS, scenarioNames } from "./model.ts";
import type { Dataset, Option, ExplorationOption, Place, Route, Neighbourhood } from "./model.ts";
import { comparisonAreas, boundsNote } from "./exploration.ts";
import { realisationDefinition } from "./realisation.ts";
import type { HistoryAuthority } from "./industrial-history.ts";
import type { LocalArea } from "./history-explorer.ts";

export const tables = {
  places: "Local economies",
  industries: "Industry estimates",
  evidence: "Products, markets and evidence",
  further: "Further industries to explore",
  neighbourhoods: "Neighbourhood deprivation",
  councils: "Council industrial history",
  local: "Local industrial history",
};
export type Table = keyof typeof tables;
export type Context = Record<string, {
  neighbourhoods: (Omit<Neighbourhood,"path"> & {population:number; employmentDeprivationRate:number; employmentDeprivedPeople:number; employmentDeprivationDecile:number})[];
  councils: Omit<HistoryAuthority,"path">[];
  local: Omit<LocalArea,"path">[];
}>;
type Lookup = Record<string,number>;
type Cell = string | number | boolean | null | undefined;
function cell(value: Cell) {
  if (value == null) return "";
  if (typeof value !== "string") return String(value);
  const safe = /^\s*[=+@\x2d]/.test(value) ? "'" + value : value;
  return /[",\r\n]/.test(safe) ? '"' + safe.replaceAll('"','""') + '"' : safe;
}
export function csv(rows: Iterable<Cell[]>) {
  const lines = [];
  for (const row of rows) lines.push(row.map(cell).join(","));
  return "\uFEFF" + lines.join("\r\n") + "\r\n";
}

export function defaultScope(data: Dataset, route: Route) {
  const groups = route.view === "compare" ? comparisonAreas(data,route) : route.area ? [route.area] : [];
  const codes = new Set(groups.flatMap(g => g.ttwas));
  const selected = data.places.filter(p => codes.has(p.code));
  const label = groups.map(g => g.name).join(" / ");
  return {selected, label, initial: selected.length ? "selection" : route.place || "england"};
}

const scenarioColumns = ["scenario","exports_lower_gbp_m","exports_upper_gbp_m","direct_fte_lower","direct_fte_upper","uk_supply_fte_lower","uk_supply_fte_upper"];
function impacts(row: Place | Option | Dataset["national"], s: typeof SCENARIOS[number]) {
  const {exports, directFte, supplyFte} = row.scenarios[s];
  return [scenarioNames[s],exports.lower,exports.upper,directFte.lower,directFte.upper,supplyFte.lower,supplyFte.upper];
}
const evidenceColumns = ["current_jobs","employment_rca","relatedness_percentile","workforce_percentile","national_opportunity_gbp_m","rca_rating","relatedness_rating","workforce_rating","export_rating","products","product_families","markets"];
function evidence(o: Option | ExplorationOption) {
  const r = o.ratings;
  return [o.currentJobs,o.employmentRca,o.relatedness,o.workforce,o.nationalOpportunity,r.comparativeAdvantage,r.relatedness,r.workforce,r.export,o.products.join(" | "),o.productFamilies.join(" | "),o.markets];
}
const ids = ["ttwa_code","ttwa_name"];
const industryIds = [...ids,"sic4","industry"];
const years = (start:number,end:number) => Array.from({length:end-start+1},(_,i)=>start+i);
const councilYears = years(1981,2026), localYears = years(2010,2026);

export function downloadFiles(data:Dataset, places:Place[], jobs:Lookup, need:Lookup, ctx?:Context, only?:Table) {
  const files: Record<string,string> = {};
  const names = new Map(places.map(p => [p.code,p.name]));
  const options = data.options.filter(o => names.has(o.ttwaCode));
  const further = (data.further ?? []).filter(o => names.has(o.ttwaCode));
  function table(key:Table, header:Cell[], rows:()=>Generator<Cell[]>) {
    if (!only || only === key) files[key+".csv"] = csv((function*(){yield header; yield* rows();})());
  }
  table("places",[...ids,"candidates","expansion","diversification","review_count","jobs_green","jobs_amber","jobs_red","need_percentile","residents_most_deprived_quintile_pct","workplace_employment_2024",...scenarioColumns],function*(){
    for(const p of places) for(const s of SCENARIOS)
      yield [p.code,p.name,p.candidateOptions,p.expansionOptions,p.diversificationOptions,p.reviewCount,p.jobsRatings.green,p.jobsRatings.amber,p.jobsRatings.red,p.localDeprivationPercentile,need[p.code],jobs[p.code],...impacts(p,s)];
  });
  table("industries",[...industryIds,"route","research_rank","route_rank",...scenarioColumns],function*(){
    for(const o of options) for(const s of SCENARIOS)
      yield [o.ttwaCode,names.get(o.ttwaCode),o.sic4,o.industry,o.route,o.rank,o.routeRank,...impacts(o,s)];
  });
  table("evidence",[...industryIds,"route","local_units","original_jobs_rating","original_allocation_share","review_required","review_reasons",...evidenceColumns],function*(){
    for(const o of options)
      yield [o.ttwaCode,names.get(o.ttwaCode),o.sic4,o.industry,o.route,o.localUnits,o.jobsRating,o.allocationShare,o.reviewRequired,o.reviewReasons.join(" | "),...evidence(o)];
  });
  table("further",[...industryIds,"estimate_status","selection_reason","occupational_strengths","occupational_gaps","adjacent_industries","required_occupations","workforce_resolution",...evidenceColumns],function*(){
    for(const o of further)
      yield [o.ttwaCode,names.get(o.ttwaCode),o.sic4,o.industry,o.estimateStatus,o.selectionReason,o.occupationalStrengths,o.occupationalGaps,o.adjacentIndustries,o.requiredOccupations,o.workforceResolution,...evidence(o)];
  });
  function details(p:Place) {
    const row = ctx?.[p.code];
    if (!row) throw Error("Missing geography for " + p.code);
    return row;
  }
  table("neighbourhoods",[...ids,"lsoa_code","lsoa_name","imd_decile_2025","population","employment_deprivation_decile","employment_deprivation_rate_pct","employment_deprived_people"],function*(){
    for(const p of places) for(const n of details(p).neighbourhoods)
      yield [p.code,p.name,n.code,n.name,n.imdDecile,n.population,n.employmentDeprivationDecile,n.employmentDeprivationRate,n.employmentDeprivedPeople];
  });
  table("councils",[...ids,"area_code","area_name","council_codes_2016","overlap_km2","sic_section","measure",...councilYears],function*(){
    for(const p of places) for(const a of details(p).councils) {
      const base = [p.code,p.name,a.code,a.name,a.codes2016.join(" | "),a.overlapKm2];
      for (const sector of ["B","C"] as const) for(const source of ["historical","bres"] as const) {
        const points = new Map(a.employment[sector][source]);
        yield [...base,sector,source==="bres"?"BRES employees":"Estimated workforce jobs",...councilYears.map(y=>points.get(y))];
      }
      for(const source of ["vat","sites"] as const) {
        const points = new Map(a.businesses[source]);
        yield [...base,"C",source==="vat"?"VAT-registered enterprises":"Business sites",...councilYears.map(y=>points.get(y))];
      }
    }
  });
  table("local",[...ids,"area_code","area_name","msoa_2011","msoa_2021","soamid","overlap_share","quality","note","sic_section","measure",...localYears],function*(){
    for(const p of places) for(const a of details(p).local) {
      const base = [p.code,p.name,a.code,a.name,...["msoa2011","msoa2021","soamid"].map(k=>a.codes[k]?.join(" | ")),a.overlapShare,a.quality,a.note];
      for (const source of ["employment","businesses"] as const) {
        const points = new Map(a[source]);
        for (const [i,sector] of [..."ABCDE"].entries())
          yield [...base,sector,source==="employment"?"BRES employees":"Business sites",...localYears.map(y=>points.get(y)?.[i])];
      }
    }
  });
  if (!only) {
    const national = names.size === data.places.length;
    if(national) files["england.csv"] = csv([["horizon",...scenarioColumns,"total_fte_lower","total_fte_upper"],...SCENARIOS.map(s=>{
      const total=data.national.scenarios[s].totalFte;
      return [data.national.projectionHorizon,...impacts(data.national,s),total?.lower,total?.upper];
    })]);
    files["README.txt"] = [
      "PIONEER Atlas | Independent Commission on Neighbourhoods",
      "Coverage: "+places.length+" whole Travel to Work Areas (TTWAs), "+options.length+" published modelled industries by place and "+further.length+" further industry records.",
      "Each table includes TTWA codes. For industries, match using TTWA and four-digit SIC. Select one scenario before adding estimates. The horizon is 2030. Money is in millions of pounds. FTE means full-time equivalent. Supply chain jobs are UK-wide.",
      boundsNote,realisationDefinition.employment,
      "Place totals include the full candidate portfolio. Industry rows cover the published expansion shortlist and all modelled diversification candidates. They may not sum to place totals. Further industries have no local estimates and are excluded from totals.",
      "Evidence is shared across scenarios. RCA is revealed comparative advantage. Product and market evidence is national. It does not identify local trade. Original ratings and allocation shares refer to the original research scenario.",
      "Local economic need uses the share of residents in the most deprived fifth of English neighbourhoods. IMD decile 1 is the most deprived. The workplace employment baseline uses ONS BRES 2024.",
      "History shows whole overlapping council comparison areas (2016 geography) and harmonised MSOAs. The same area may appear in multiple TTWAs. Do not sum these rows across TTWAs. Compare only within a source. Blank cells are unavailable, zero is an observed zero. Avoid change calculations on high_caution rows.",
      "SIC sections: A agriculture, forestry and fishing, B mining and quarrying, C manufacturing, D energy supply, E water and waste management.",
      "Source release "+data.manifest.sourceCommit+" | "+realisationDefinition.version,
      "https://rmudie96.github.io/pioneer-atlas/"
    ].join("\r\n\r\n");
  }
  return files;
}


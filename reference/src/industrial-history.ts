export type Observation = [number, number | null];
export type HistoryAuthority = {
  code: string; name: string; codes2016: string[]; path: string; overlapKm2: number;
  employment: Record<'B' | 'C', { historical: Observation[]; bres: Observation[] }>;
  businesses: { vat: Observation[]; sites: Observation[] };
};
export type HistoryData = {
  ttwaCode: string; ttwaName: string; defaultAuthority: string; defaultReason: 'name' | 'overlap'; ttwaPath: string;
  authorities: HistoryAuthority[];
};
export type HistorySeries = { label: string; unit: string; points: Observation[]; colour: string; dashed?: boolean };
export function historySeries(authority: HistoryAuthority, measure: 'employment' | 'businesses', sector: 'B' | 'C'): HistorySeries[] {
  return measure === 'employment' ? [
    { label: 'Historical estimates · 1981–2018', unit: 'Estimated workforce jobs', points: authority.employment[sector].historical, colour: '#a34728' },
    { label: 'BRES employees · 2015–2024', unit: 'Employee jobs', points: authority.employment[sector].bres, colour: '#086c60', dashed: true },
  ] : [
    { label: 'VAT enterprises · 1994–2008', unit: 'VAT-registered enterprises', points: authority.businesses.vat, colour: '#a34728' },
    { label: 'Business sites · 2010–2026', unit: 'Business local units', points: authority.businesses.sites, colour: '#086c60', dashed: true },
  ];
}
// Missing observations must break the line, rather than becoming zero or being bridged.
export function historyLine(points: Observation[], x: (n: number) => number, y: (n: number) => number): string {
  let drawing = false;
  return points.map(([year,value]) => {
    if (value === null || !Number.isFinite(value)) { drawing = false; return ''; }
    const segment = `${drawing ? 'L' : 'M'}${x(year).toFixed(2)},${y(value).toFixed(2)}`;
    drawing = true; return segment;
  }).join(' ');
}
export function historyCsv(data: HistoryData, authority: HistoryAuthority, measure: 'employment' | 'businesses', sector: 'B' | 'C'): string {
  const rows: (string | number)[][] = [['ttwa_context_code','ttwa_context_name','historical_area_code','historical_area_name','geography','sector','source','unit','year','value']];
  for (const s of historySeries(authority, measure, sector)) for (const [year,value] of s.points) {
    rows.push([data.ttwaCode,data.ttwaName,authority.code,authority.name,'Whole 2016-based council comparison area',measure === 'businesses' || sector === 'C' ? 'Manufacturing' : 'Mining and quarrying',s.label,s.unit,year,value ?? '']);
  }
  return rows.map(row => row.map(cell => `"${String(cell).replaceAll('"','""')}"`).join(',')).join('\r\n');
}

"""Build presentation-only history assets. Never allocate jobs between geographies.

Usage: python scripts/build-industrial-history.py path/to/Deindustrialisation_map.zip
Requires shapely and pyproj. Source archive remains outside the repository.
"""
import hashlib
import json
import sys
import zipfile
from pathlib import Path
from shapely.geometry import shape
from shapely.ops import transform, unary_union
from shapely import make_valid
from pyproj import Transformer

ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / 'reference/public/context/industrial-history'
OUT.mkdir(parents=True, exist_ok=True)
archive = Path(sys.argv[1])
with zipfile.ZipFile(archive) as z:
    raw = z.read('industrial_map_data.js')
data = json.JSONDecoder().raw_decode(raw.decode('utf-8').split('window.INDUSTRY_DATA=', 1)[1])[0]
places = json.loads((ROOT / 'data/ttwa-summary.json').read_text())
codes = {p['code'] for p in places}
ttwas = json.loads((ROOT / 'ttwa-uk.geojson').read_text())
project = Transformer.from_crs(4326, 27700, always_xy=True).transform
lads = {f['properties']['code']: make_valid(transform(project, shape(f['geometry']))) for f in data['lad_boundaries']['features']}
emp = data['sources']['employment_lad']
vat = data['sources']['manufacturing_vat_lad2016']
modern = data['sources']['manufacturing_modern_lad2016']

def series(values, code, index=None):
    rows = []
    for year, block in sorted(values.items()):
        value = block.get(code)
        if index is not None and value is not None:
            value = value[index]
        rows.append([int(year), value])
    return rows

def write(name, obj):
    (OUT / name).write_text(json.dumps(obj, ensure_ascii=False, separators=(',', ':')), encoding='utf-8')

def svg_path(geometry, bounds):
    x0, y0, x1, y1 = bounds
    scale = min(588 / (x1-x0), 348 / (y1-y0))
    ox, oy = (620 - (x1-x0)*scale)/2, (380 - (y1-y0)*scale)/2
    def polygons(g):
        if g.geom_type == 'Polygon': yield g
        elif hasattr(g, 'geoms'):
            for part in g.geoms: yield from polygons(part)
    paths = []
    for polygon in polygons(geometry.simplify(70, preserve_topology=True)):
        for ring in [polygon.exterior, *polygon.interiors]:
            points = [(ox+(x-x0)*scale, oy+(y1-y)*scale) for x,y in ring.coords]
            paths.append('M'+'L'.join(f'{x:.2f},{y:.2f}' for x,y in points)+'Z')
    return ''.join(paths)

audit = []
for f in ttwas['features']:
    code = f['properties']['TTWA11CD']
    if code not in codes: continue
    ttwa = make_valid(shape(f['geometry']))
    matches, excluded = [], []
    for ladcode, lad in lads.items():
        if not ttwa.intersects(lad): continue
        overlap = ttwa.intersection(lad).area
        # Ignore tiny coastal/boundary slivers between independently generalised files.
        threshold = max(10000, min(ttwa.area, lad.area) * .001)
        if overlap <= threshold:
            if overlap: excluded.append({'code': ladcode, 'overlapM2': round(overlap), 'thresholdM2': round(threshold)})
            continue
        matches.append((ladcode, overlap))
    matches.sort(key=lambda x: (-x[1], x[0]))
    assert matches, code
    bounds = unary_union([ttwa, *(lads[c] for c,_ in matches)]).bounds
    authorities = []
    for ladcode, overlap in matches:
        u = data['lad_units'][ladcode]
        authorities.append(dict(code=ladcode, name=u['name'], codes2016=u['codes_2016'],
            path=svg_path(lads[ladcode], bounds), overlapKm2=round(overlap/1e6, 3),
            employment={sector: {'historical': series(emp['historical_values'], ladcode, i), 'bres': series(emp['bres_values'], ladcode, i)} for i,sector in enumerate(['B','C'])},
            businesses={'vat': series(vat['values'], ladcode), 'sites': series(modern['values'], ladcode)}))
    name = f['properties']['TTWA11NM']
    named = next((c for c,_ in matches if data['lad_units'][c]['name'].casefold() == name.casefold()), None)
    write(code+'.json', dict(ttwaCode=code, ttwaName=name, defaultAuthority=named or matches[0][0], defaultReason='name' if named else 'overlap', ttwaPath=svg_path(ttwa,bounds), authorities=authorities))
    audit.append(dict(ttwaCode=code, authorities=[c for c,_ in matches], excludedSlivers=excluded))

assert len(audit) == 149
write('provenance.json', dict(sourceFile='Deindustrialisation_map.zip / industrial_map_data.js',
    sourceSha256=hashlib.sha256(raw).hexdigest(), sourceGeneratedAt=data['generated_at'],
    ttwaSha256=hashlib.sha256((ROOT/'ttwa-uk.geojson').read_bytes()).hexdigest(),
    geography='2011 TTWAs and commissioned 2016-based council comparison areas, including three grouped areas.',
    matching='Intersect source boundaries in EPSG:27700. Exclude intersections no larger than 0.01 km2 or 0.1% of the smaller polygon, whichever is larger, as boundary slivers. Default is the same-named overlapping council area when present, otherwise largest land-area overlap, not population or employment. Geometry simplified by 70m for display only, after matching. Whole-authority counts retained without allocation.',
    interpretation='Historical workforce estimates and BRES employees remain separate, with both sources retained for 2015-2018. VAT-registered enterprise stocks and modern local-unit counts remain separate. Nulls retained. No 2009 business observation. No comparison to PIONEER potential FTE or recalculation of opportunities.',
    sources=[{'name':'Historical workforce estimates, 1981–2018 (Calvert Jump)', 'url':'https://papers.ssrn.com/sol3/papers.cfm?abstract_id=3742808'},
             {'name':'BRES employee counts, 2015–2024 (Nomis)', 'url':'https://www.nomisweb.co.uk/datasets/newbres6pub'},
             {'name':'VAT-registered manufacturing enterprises, 1994–2008', 'url':'https://www.data.gov.uk/dataset/ffd1e7c8-90ff-4824-969b-6443c9b08476/vat_registered_businesses'},
             {'name':'IDBR business local units, 2010–2026 (Nomis)', 'url':'https://www.nomisweb.co.uk/datasets/idbrlu'}],
    audit=audit))
print(f'Built {len(audit)} TTWA profiles; {sum(len(x["authorities"]) for x in audit)} council-area links. Research inputs unchanged.')

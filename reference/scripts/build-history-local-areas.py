"""Preserve commissioned harmonised MSOA data in lazy-loaded TTWA map tiles.
Usage: python scripts/build-history-local-areas.py Deindustrialisation_map.zip
No employment allocation or changes to PIONEER research inputs.
"""
import json, sys, zipfile, hashlib
from pathlib import Path
from shapely.geometry import shape
from shapely.ops import transform, unary_union
from shapely import make_valid, STRtree
from pyproj import Transformer

ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT/'reference/public/context/industrial-history/local-areas'
OUT.mkdir(parents=True, exist_ok=True)
with zipfile.ZipFile(sys.argv[1]) as z: raw = z.read('industrial_map_data.js')
d = json.JSONDecoder().raw_decode(raw.decode('utf-8').split('window.INDUSTRY_DATA=',1)[1])[0]
project = Transformer.from_crs(4326,27700,always_xy=True).transform
features = d['boundaries']['features']
geoms = [make_valid(transform(project,shape(f['geometry']))) for f in features]
tree = STRtree(geoms)
allowed = {p['code'] for p in json.loads((ROOT/'data/ttwa-summary.json').read_text())}

def path(g,bounds):
    x0,y0,x1,y1=bounds
    scale=min(588/(x1-x0),348/(y1-y0))
    ox,oy=(620-(x1-x0)*scale)/2,(380-(y1-y0)*scale)/2
    def polys(g):
        if g.geom_type=='Polygon': yield g
        elif hasattr(g,'geoms'):
            for part in g.geoms: yield from polys(part)
    result=[]
    for poly in polys(g.simplify(15,preserve_topology=True)):
        for ring in [poly.exterior,*poly.interiors]:
            result.append('M'+'L'.join(f'{ox+(x-x0)*scale:.2f},{oy+(y1-y)*scale:.2f}' for x,y in ring.coords)+'Z')
    return ''.join(result)

def write(name,obj): (OUT/name).write_text(json.dumps(obj,ensure_ascii=False,separators=(',',':')),encoding='utf-8')
audit=[]
for f in json.loads((ROOT/'ttwa-uk.geojson').read_text())['features']:
    code=f['properties']['TTWA11CD']
    if code not in allowed: continue
    ttwa=make_valid(shape(f['geometry']))
    matches=[]
    for i in tree.query(ttwa,predicate='intersects'):
        g=geoms[i]; overlap=ttwa.intersection(g).area
        if overlap>max(10000,min(ttwa.area,g.area)*.001): matches.append((int(i),overlap))
    matches.sort(key=lambda v:features[v[0]]['properties']['code'])
    bounds=unary_union([ttwa,*[geoms[i] for i,_ in matches]]).bounds
    areas=[]
    for i,overlap in matches:
        key=features[i]['properties']['code']; u=d['units'][key]
        a=dict(code=key,name=u['name'],path=path(geoms[i],bounds),quality=u['quality'],codes=u['codes'],note=u['geographic_note'],overlapShare=round(overlap/geoms[i].area,6))
        for kind in ['employment','businesses']:
            source=d['sources'][kind]
            a[kind]=[[year,source['values'].get(str(year),{}).get(key)] for year in source['years']]
            # Exact source vectors, including nulls; no allocation or interpolation.
            assert all(v is None or len(v)==5 for _,v in a[kind])
        areas.append(a)
    assert areas,code
    write(code+'.json',dict(ttwaCode=code,ttwaName=f['properties']['TTWA11NM'],ttwaPath=path(ttwa,bounds),areas=areas))
    audit.append(dict(ttwaCode=code,areas=[a['code'] for a in areas]))
assert len(audit)==149
write('provenance.json',dict(sourceSha256=hashlib.sha256(raw).hexdigest(),sourceGeneratedAt=d['generated_at'],matching='Whole supplied harmonised MSOA units overlapping 2011 TTWAs. Slivers <= max(0.01 km2, 0.1% of smaller polygon) excluded. Counts never apportioned; display simplified by 15m.',quality=d['quality'],sourceUnitCount=len(d['units']),audit=audit))
print(f'Built {len(audit)} local-area maps; {sum(len(a["areas"]) for a in audit)} area links.')

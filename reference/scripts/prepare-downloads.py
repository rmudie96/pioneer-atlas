"""Build public PIONEER download inputs from the final ranked model and UK trade evidence.
Run with python scripts/prepare-downloads.py <path to processed data>.
ITC product-market estimates are UK-wide. Convert US$ thousands to whole pounds using the model rate.
"""
import csv
import gzip
import json
import sys
from collections import defaultdict
from decimal import Decimal, ROUND_HALF_UP
from pathlib import Path

source = Path(sys.argv[1])
root = Path(__file__).resolve().parents[1]
out = root / "public/context"

def rows(name):
    with (source / (name + "_v1.csv")).open(encoding="utf-8-sig", newline="") as data:
        yield from csv.DictReader(data)

def write(name, obj):
    raw = json.dumps(obj, ensure_ascii=False, separators=(",",":"), allow_nan=False).encode()
    packed = gzip.compress(raw, compresslevel=9, mtime=0)
    (out / (name+".bin")).write_bytes(packed)
    print(name, len(raw), len(packed), flush=True)

def check(condition, message):
    if not condition:
        raise ValueError(message)

titles = {}
areas = defaultdict(dict)
expected = {}
for r in rows("ttwa_industry_ranked_propositions"):
    sic, area = r["sic4_code"], r["ttwa_code"]
    titles[sic] = r["sic4_description"]
    expected[sic] = int(r["linked_itc_products"])
    route = r["candidate_route"].capitalize()
    check(route in ("Expansion","Diversification") and sic not in areas[area], (area,sic))
    values = [float(r[f"transformational_{bound}_{measure}"])
              for measure in ("direct_jobs","exports_gbp_million") for bound in ("lower","upper")]
    check(0 <= values[0] <= values[1] and 0 <= values[2] <= values[3], (area,sic,values))
    areas[area][sic] = [route,*values]

summary = json.loads((root.parent/"data/ttwa-summary.json").read_text(encoding="utf-8"))
check(len(summary)==len(areas)==149 and len(titles)==89, "Unexpected model coverage")
for p in summary:
    records = list(areas[p["code"]].values())
    check(len(records)==p["candidateOptions"],p["code"])
    check(sum(r[0]=="Expansion" for r in records)==p["expansionOptions"],p["code"])
    for i,key in enumerate(("directFte","exports")):
        for j,bound in enumerate(("lower","upper")):
            model = sum(r[1+2*i+j] for r in records)
            headline = p["scenarios"]["transformational"][key][bound]
            check(abs(model-headline)<=(0.05001 if i==0 else 0.000501), (p["code"], model,headline))
check(sum(map(len,areas.values()))==5889,"Incomplete area-sector model")
write("pioneer-sectors",dict(titles=titles,areas=areas))

links = defaultdict(list)
descriptions = {}
market_counts = {}
for r in rows("national_product_industry_opportunities"):
    sic, code = r["sic4_code"],r["itc_product_group_code"]
    if sic not in titles or r["clean_product_industry_core"]!="True" or float(r["sic_allocated_unrealized_potential_usd_thousand"])<=0:
        continue
    descriptions[code] = r["itc_product_group_description"]
    market_counts[code] = int(r["markets_with_unrealized_potential"])
    links[sic].append(code)
for sic, count in expected.items():
    check(len(set(links[sic]))==len(links[sic])==count,(sic,count))
markets = defaultdict(dict)
gbp_per_usd = Decimal("0.74")
def pounds(row, field):
    usd_thousands = Decimal(row[field+"_usd_thousand"])
    check(usd_thousands.is_finite() and usd_thousands >= 0, (field,usd_thousands))
    return int((usd_thousands * 1000 * gbp_per_usd).to_integral_value(rounding=ROUND_HALF_UP))

for r in rows("itc_export_potential_product_market"):
    code = r["itc_product_group_code"]
    if code not in descriptions or float(r["unrealized_potential_usd_thousand"] or 0)<=0:
        continue
    name = r["market"].strip()
    check(name and name not in markets[code],(code,name))
    check(r["monetary_unit"]=="US$ thousand" and r["projection_horizon"]=="2030"
          and r["current_exports_reference"]=="weighted_average_2020_2024", (code,name))
    values = [pounds(r,k) for k in ("current_exports","export_potential","unrealized_potential")]
    check(abs(values[1]-values[0]-values[2])<=1,(code,name,values))
    markets[code][name] = values
for code, count in market_counts.items():
    check(len(markets[code])==count,(code,count,len(markets[code])))
countries = sorted(set(m for row in markets.values() for m in row))
indexes = {name:i for i,name in enumerate(countries)}
products = {}
for code,desc in descriptions.items():
    pairs = sorted(markets[code].items(),key=lambda item: -item[1][2])
    products[code] = [desc,[[indexes[name],*values] for name,values in pairs]]
check(sum(map(len,markets.values()))==144178,"Incomplete ITC market table")
write("pioneer-itc",dict(links=links,products=products,countries=countries,gbpPerUsd=float(gbp_per_usd)))

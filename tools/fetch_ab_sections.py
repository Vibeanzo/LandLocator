#!/usr/bin/env python3
"""Download Alberta Township System (ATS v4.1) section polygons from the
Government of Alberta GeoSpatial MapServer (Open Government Licence - Alberta).

Writes one JSON-lines file per page: {"m","rge","twp","sec","ring":[[lon,lat],...]}
Usage: fetch_ab_sections.py OUT_DIR
"""
import json, os, sys, time, urllib.parse, urllib.request
from concurrent.futures import ThreadPoolExecutor

BASE = "https://geospatial.alberta.ca/titan/rest/services/base/alberta_township_system/MapServer/1/query"
PAGE = 1000
WHERE = "RA = ' '"  # section polygons only (not road-allowance slivers)

def get(params):
    url = BASE + "?" + urllib.parse.urlencode(params)
    for attempt in range(6):
        try:
            with urllib.request.urlopen(url, timeout=120) as r:
                return json.load(r)
        except Exception as e:  # network hiccup: back off and retry
            time.sleep(2 ** attempt)
    raise RuntimeError("failed: " + url)

def fetch_page(args):
    out_dir, offset = args
    path = os.path.join(out_dir, f"page_{offset:07d}.jsonl")
    if os.path.exists(path):
        return
    d = get({"where": WHERE, "outFields": "M,RGE,TWP,SEC", "returnGeometry": "true",
             "outSR": 4326, "geometryPrecision": 6, "orderByFields": "OBJECTID",
             "resultOffset": offset, "resultRecordCount": PAGE, "f": "json"})
    lines = []
    for f in d["features"]:
        a = f["attributes"]
        rings = f["geometry"]["rings"]
        ring = max(rings, key=len)
        lines.append(json.dumps({"m": a["M"], "rge": a["RGE"], "twp": a["TWP"], "sec": a["SEC"], "ring": ring}))
    with open(path + ".tmp", "w") as fh:
        fh.write("\n".join(lines) + "\n")
    os.rename(path + ".tmp", path)

def main():
    out_dir = sys.argv[1]
    os.makedirs(out_dir, exist_ok=True)
    total = get({"where": WHERE, "returnCountOnly": "true", "f": "json"})["count"]
    print("sections:", total, flush=True)
    jobs = [(out_dir, o) for o in range(0, total, PAGE)]
    with ThreadPoolExecutor(4) as ex:
        for i, _ in enumerate(ex.map(fetch_page, jobs)):
            if i % 25 == 0:
                print(f"{i+1}/{len(jobs)}", flush=True)
    print("done", flush=True)

if __name__ == "__main__":
    main()

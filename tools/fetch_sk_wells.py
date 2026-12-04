#!/usr/bin/env python3
"""Download Saskatchewan petroleum well surface locations (land location + coordinates)
from the Government of Saskatchewan Ministry of Energy and Resources public GIS service.
They are used only as reference points to calibrate the theoretical DLS grid.
Usage: fetch_sk_wells.py OUT_FILE
"""
import json, sys, time, urllib.parse, urllib.request
from concurrent.futures import ThreadPoolExecutor

BASE = "https://gis.saskatchewan.ca/arcgis/rest/services/Economy/Petroleum/MapServer"
PAGE = 2000

def get(layer, params):
    url = f"{BASE}/{layer}/query?" + urllib.parse.urlencode(params)
    for attempt in range(6):
        try:
            with urllib.request.urlopen(url, timeout=120) as r:
                d = json.load(r)
                if "error" in d:
                    raise RuntimeError(d["error"])
                return d
        except Exception:
            time.sleep(2 ** attempt)
    raise RuntimeError("failed: " + url)

def page(job):
    layer, off = job
    d = get(layer, {"where": "1=1", "outFields": "SURFACELANDLOCATION", "returnGeometry": "true",
                    "outSR": 4326, "geometryPrecision": 6, "orderByFields": "OBJECTID",
                    "resultOffset": off, "resultRecordCount": PAGE, "f": "json"})
    return [(f["attributes"]["SURFACELANDLOCATION"], f["geometry"]["x"], f["geometry"]["y"])
            for f in d["features"] if f.get("geometry", {}).get("x") is not None]

def main():
    jobs = []
    for layer in (0, 1):
        n = get(layer, {"where": "1=1", "returnCountOnly": "true", "f": "json"})["count"]
        jobs += [(layer, o) for o in range(0, n, PAGE)]
    seen = set()
    with open(sys.argv[1], "w") as fh, ThreadPoolExecutor(4) as ex:
        for rows in ex.map(page, jobs):
            for lld, x, y in rows:
                k = (lld, round(x, 5), round(y, 5))
                if lld and k not in seen:
                    seen.add(k)
                    fh.write(json.dumps({"lld": lld, "lon": x, "lat": y}) + "\n")
    print("unique surface locations:", len(seen))

if __name__ == "__main__":
    main()

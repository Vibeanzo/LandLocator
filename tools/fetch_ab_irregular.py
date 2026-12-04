#!/usr/bin/env python3
"""For sections whose shape is not a standard square (partial sections along
meridians, the provincial border, correction lines), download their actual
LSD and quarter-section polygons so the app can use exact centroids.
Usage: fetch_ab_irregular.py SECTIONS_DIR OUT_FILE
"""
import json, sys, time, urllib.parse, urllib.request
from collections import defaultdict
from concurrent.futures import ThreadPoolExecutor
from ats_common import load_sections, is_irregular, ring_centroid

BASE = "https://geospatial.alberta.ca/titan/rest/services/base/alberta_township_system/MapServer"

def query(layer, params):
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

def fetch_township(job):
    (m, twp, rge), secs = job
    where = f"M={m} AND TWP={twp} AND RGE={rge} AND SEC IN ({','.join(map(str, sorted(secs)))}) AND RA=' '"
    out = []
    for layer, kind, field in ((5, "lsd", "LS"), (3, "qs", "QS")):
        d = query(layer, {"where": where, "outFields": f"SEC,{field}", "returnGeometry": "true",
                          "outSR": 4326, "geometryPrecision": 6, "f": "json"})
        for f in d["features"]:
            a = f["attributes"]
            ring = max(f["geometry"]["rings"], key=len)
            lon, lat = ring_centroid(ring)
            out.append({"m": m, "twp": twp, "rge": rge, "sec": a["SEC"], "kind": kind,
                        "id": str(a[field]).strip(), "lon": round(lon, 6), "lat": round(lat, 6)})
    return out

def main():
    src, out_file = sys.argv[1], sys.argv[2]
    done = set()
    try:  # resume / top-up: skip sections already in OUT_FILE
        for line in open(out_file):
            r = json.loads(line)
            done.add((r["m"], r["twp"], r["rge"], r["sec"]))
    except FileNotFoundError:
        pass
    groups = defaultdict(list)
    for s in load_sections(src):
        if is_irregular(s["ring"]) and (s["m"], s["twp"], s["rge"], s["sec"]) not in done:
            groups[(s["m"], s["twp"], s["rge"])].append(s["sec"])
    jobs = list(groups.items())
    print("irregular townships:", len(jobs), "sections:", sum(len(v) for v in groups.values()), flush=True)
    with open(out_file, "a") as fh, ThreadPoolExecutor(4) as ex:
        for i, rows in enumerate(ex.map(fetch_township, jobs)):
            for r in rows:
                fh.write(json.dumps(r) + "\n")
            if i % 100 == 0:
                print(f"{i+1}/{len(jobs)}", flush=True)
    print("done", flush=True)

if __name__ == "__main__":
    main()

#!/usr/bin/env python3
"""Check that LSD centres interpolated from section corners match the official
ATS LSD polygons. Samples random townships. Usage: validate_ab_bilinear.py SECTIONS_DIR [N]"""
import math, random, sys
from ats_common import load_sections, is_irregular, corners, bilinear, lsd_uv, ring_centroid
from fetch_ab_irregular import query

def dist_m(a, b):
    c = math.cos(math.radians(a[1]))
    return math.hypot((a[0]-b[0])*c*111320, (a[1]-b[1])*111320)

secs = {}
for s in load_sections(sys.argv[1]):
    secs[(s["m"], s["twp"], s["rge"], s["sec"])] = s["ring"]
twps = sorted({k[:3] for k in secs})
random.seed(1)
errs = []
for m, twp, rge in random.sample(twps, int(sys.argv[2]) if len(sys.argv) > 2 else 40):
    d = query(5, {"where": f"M={m} AND TWP={twp} AND RGE={rge} AND RA=' '", "outFields": "SEC,LS",
                  "returnGeometry": "true", "outSR": 4326, "geometryPrecision": 6, "f": "json"})
    for f in d["features"]:
        a = f["attributes"]; ring = secs.get((m, twp, rge, a["SEC"]))
        if ring is None or is_irregular(ring):
            continue
        est = bilinear(corners(ring), *lsd_uv(int(a["LS"])))
        act = ring_centroid(max(f["geometry"]["rings"], key=len))
        errs.append(dist_m(est, act))
errs.sort()
n = len(errs)
print(f"LSDs checked: {n}")
for q in (0.5, 0.9, 0.99, 1.0):
    print(f"  p{int(q*100)}: {errs[int(q*(n-1))]:.1f} m")

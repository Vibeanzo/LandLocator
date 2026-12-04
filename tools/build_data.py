#!/usr/bin/env python3
"""Build the offline grid data shipped inside the app.

Inputs (from the fetch_* scripts):
  AB_DIR        Alberta ATS section polygons   (fetch_ab_sections.py)
  AB_IRREGULAR  LSD/quarter centroids for irregular Alberta sections (fetch_ab_irregular.py)
  SK_WELLS      Saskatchewan well surface locations (fetch_sk_wells.py)
Outputs (in OUT_DIR):
  ab-grid.llg          Alberta section corners + irregular-section centroids, gzip-compressed
                       (not named .gz: Android's packager would silently unpack and rename it)
                       (not named .gz: Android's packager would silently unpack and rename it)
  sk-calibration.json  per-township offsets that correct the theoretical DLS grid
  theory-fixtures.json reference values for app unit tests
Usage: build_data.py AB_DIR AB_IRREGULAR SK_WELLS OUT_DIR
"""
import gzip, json, math, os, re, struct, sys
from collections import defaultdict
import dls_theory as T
from ats_common import load_sections, is_irregular, corners, ring_centroid, lsd_uv

QS_CODE = {"NE": 17, "NW": 18, "SE": 19, "SW": 20}

def skey(m, twp, rge, sec):
    return (m << 24) | (twp << 16) | (rge << 8) | sec

def build_ab(ab_dir, irr_file, out_dir):
    secs = []
    for s in load_sections(ab_dir):
        r = s["ring"]
        irr = is_irregular(r)
        sw, se, nw, ne = corners(r)
        secs.append((skey(s["m"], s["twp"], s["rge"], s["sec"]), sw, se, nw, ne, irr, ring_centroid(r)))
    secs.sort(key=lambda t: t[0])
    points = {}
    for line in open(irr_file):
        p = json.loads(line)
        code = int(p["id"]) if p["kind"] == "lsd" else QS_CODE[p["id"]]
        points[skey(p["m"], p["twp"], p["rge"], p["sec"]) * 32 + code] = (p["lon"], p["lat"])
    for k, sw, se, nw, ne, irr, cen in secs:
        if irr:
            points[k * 32] = cen  # code 0: true section centroid
    pkeys = sorted(points)

    def e6(x): return int(round(x * 1e6))
    def d5(a, b):
        v = int(round((a - b) * 1e5))
        assert -32768 <= v <= 32767, v
        return v
    n, np_ = len(secs), len(pkeys)
    buf = bytearray(b"LLG1" + struct.pack("<II", n, np_))
    # columnar layout compresses far better than row records
    buf += struct.pack(f"<{n}I", *[s[0] for s in secs])
    buf += struct.pack(f"<{n}i", *[e6(s[1][1]) for s in secs])   # SW lat
    buf += struct.pack(f"<{n}i", *[e6(s[1][0]) for s in secs])   # SW lon
    for idx, axis in ((2, 1), (2, 0), (3, 1), (3, 0), (4, 1), (4, 0)):  # SE, NW, NE deltas
        buf += struct.pack(f"<{n}h", *[d5(s[idx][axis], s[1][axis]) for s in secs])
    buf += bytes(1 if s[5] else 0 for s in secs)
    buf += struct.pack(f"<{np_}I", *pkeys)
    buf += struct.pack(f"<{np_}i", *[e6(points[k][1]) for k in pkeys])
    buf += struct.pack(f"<{np_}i", *[e6(points[k][0]) for k in pkeys])
    with gzip.open(os.path.join(out_dir, "ab-grid.llg"), "wb", compresslevel=9) as fh:
        fh.write(bytes(buf))
    print(f"AB: {n} sections ({sum(s[5] for s in secs)} irregular), {np_} exact points, {len(buf)/1e6:.1f} MB raw")
    return secs

# ---------------- Saskatchewan calibration ----------------
SK_EXTENT = {1: (25, 34), 2: (1, 30), 3: (1, 30)}   # meridian: range span covering Saskatchewan
TWP_MAX = 126
LLD = re.compile(r"^(\d\d)-(\d\d)-(\d\d\d)-(\d\d)W(\d)$")

def median(a):
    a = sorted(a); n = len(a)
    return a[n // 2] if n % 2 else (a[n // 2 - 1] + a[n // 2]) / 2

def residual_m(lon, lat, m, twp, rge, sec, u, v):
    x, y = T.point(m, twp, rge, sec, u, v)
    return (lon - x) * 111320 * math.cos(math.radians(lat)), (lat - y) * 111320

def build_sk(wells_file, out_dir):
    by_twp = defaultdict(list)
    for line in open(wells_file):
        d = json.loads(line)
        mm = LLD.match(d["lld"].strip())
        if not mm:
            continue
        lsd, sec, twp, rge, m = map(int, mm.groups())
        if m not in SK_EXTENT or not (1 <= lsd <= 16 and 1 <= sec <= 36):
            continue
        by_twp[(m, twp, rge)].append(residual_m(d["lon"], d["lat"], m, twp, rge, sec, *lsd_uv(lsd)))
    calib = {}
    for k, v in by_twp.items():
        if len(v) >= 3:
            dx, dy = median([e[0] for e in v]), median([e[1] for e in v])
            # drop wells that disagree wildly (typos in land location), then re-take the median
            v2 = [e for e in v if math.hypot(e[0] - dx, e[1] - dy) < 1000]
            if len(v2) >= 3:
                calib[k] = (median([e[0] for e in v2]), median([e[1] for e in v2]))
    out = {"version": 1, "H": T.H, "W": T.W, "meridians": {}}
    counts = [0, 0, 0]
    for m, (r0, r1) in SK_EXTENT.items():
        pts = [(t, r, o) for (mm, t, r), o in calib.items() if mm == m]
        nr = r1 - r0 + 1
        dx, dy, q = [], [], []
        for twp in range(1, TWP_MAX + 1):
            for rge in range(r0, r1 + 1):
                if (m, twp, rge) in calib:
                    o, cls = calib[(m, twp, rge)], 0
                else:
                    near = sorted((math.hypot(t - twp, r - rge), o) for t, r, o in pts)[:6]
                    w = [1 / (d * d) for d, _ in near]
                    o = (sum(wi * c[0] for wi, (_, c) in zip(w, near)) / sum(w),
                         sum(wi * c[1] for wi, (_, c) in zip(w, near)) / sum(w))
                    cls = 1 if near[0][0] <= 6 else 2
                dx.append(round(o[0])); dy.append(round(o[1])); q.append(cls); counts[cls] += 1
        out["meridians"][str(m)] = {"rgeMin": r0, "rgeMax": r1, "twpMax": TWP_MAX, "dx": dx, "dy": dy, "q": q}
    with open(os.path.join(out_dir, "sk-calibration.json"), "w") as fh:
        json.dump(out, fh, separators=(",", ":"))
    print(f"SK: {sum(len(v) for v in by_twp.values())} wells, townships calibrated/interpolated/extrapolated = {counts}")

def build_fixtures(secs, out_dir):
    """Reference values so the TypeScript port can be checked against Python."""
    cases = []
    for m, twp, rge, sec, u, v in [(4, 50, 1, 30, .875, .125), (2, 1, 1, 1, .5, .5), (3, 48, 17, 6, .125, .875),
                                   (1, 10, 32, 36, .25, .75), (5, 126, 30, 19, .5, .5), (6, 77, 14, 12, .625, .375)]:
        lon, lat = T.point(m, twp, rge, sec, u, v)
        cases.append({"m": m, "twp": twp, "rge": rge, "sec": sec, "u": u, "v": v, "lon": lon, "lat": lat})
    with open(os.path.join(out_dir, "theory-fixtures.json"), "w") as fh:
        json.dump(cases, fh, indent=1)

if __name__ == "__main__":
    ab_dir, irr, wells, out_dir = sys.argv[1:5]
    os.makedirs(out_dir, exist_ok=True)
    secs = build_ab(ab_dir, irr, out_dir)
    build_sk(wells, out_dir)
    build_fixtures(secs, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "app", "test", "fixtures"))

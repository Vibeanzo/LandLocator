"""Shared helpers for building the LandLocator Alberta grid dataset."""
import glob, json, math

def load_sections(src_dir):
    for p in sorted(glob.glob(f"{src_dir}/page_*.jsonl")):
        for line in open(p):
            if line.strip():
                yield json.loads(line)

def ring_area_sections(ring):
    """Polygon area in units of one standard section (2.59 km^2)."""
    c = math.cos(math.radians(ring[0][1]))
    a = 0.0
    for (x1, y1), (x2, y2) in zip(ring, ring[1:]):
        a += (x1 * c) * y2 - (x2 * c) * y1
    return abs(a) / 2 * 111320 ** 2 / 2.59e6

def ring_centroid(ring):
    c = math.cos(math.radians(ring[0][1]))
    a = cx = cy = 0.0
    for (x1, y1), (x2, y2) in zip(ring, ring[1:]):
        x1c, x2c = x1 * c, x2 * c
        cr = x1c * y2 - x2c * y1
        a += cr; cx += (x1c + x2c) * cr; cy += (y1 + y2) * cr
    if abs(a) < 1e-15:
        xs = [p[0] for p in ring]; ys = [p[1] for p in ring]
        return sum(xs) / len(xs), sum(ys) / len(ys)
    return cx / (3 * a) / c, cy / (3 * a)

def corners(ring):
    """SW, SE, NW, NE corners of a roughly rectangular ring, as (lon, lat)."""
    c = math.cos(math.radians(ring[0][1]))
    pts = ring[:-1]
    sw = min(pts, key=lambda p: p[0] * c + p[1])
    ne = max(pts, key=lambda p: p[0] * c + p[1])
    se = max(pts, key=lambda p: p[0] * c - p[1])
    nw = min(pts, key=lambda p: p[0] * c - p[1])
    return sw, se, nw, ne

def bilinear(cs, u, v):
    """u: 0 = west .. 1 = east, v: 0 = south .. 1 = north."""
    sw, se, nw, ne = cs
    lon = (1-u)*(1-v)*sw[0] + u*(1-v)*se[0] + (1-u)*v*nw[0] + u*v*ne[0]
    lat = (1-u)*(1-v)*sw[1] + u*(1-v)*se[1] + (1-u)*v*nw[1] + u*v*ne[1]
    return lon, lat

# LSD layout inside a section (row 0 = south, col 0 = west)
LSD_POS = {}
for n in range(1, 17):
    row = (n - 1) // 4
    k = (n - 1) % 4
    col = 3 - k if row % 2 == 0 else k   # rows 0,2 run east->west; rows 1,3 west->east
    LSD_POS[n] = (row, col)

def lsd_uv(n):
    row, col = LSD_POS[n]
    return (col + 0.5) / 4, (row + 0.5) / 4

QUARTER_UV = {"SW": (0.25, 0.25), "SE": (0.75, 0.25), "NW": (0.25, 0.75), "NE": (0.75, 0.75)}

def centroid_offset_m(ring):
    """Distance between the true centroid and the corner-interpolated centre."""
    c = ring_centroid(ring)
    b = bilinear(corners(ring), 0.5, 0.5)
    return math.hypot((c[0] - b[0]) * 111320 * math.cos(math.radians(c[1])), (c[1] - b[1]) * 111320)

def is_irregular(ring):
    """True when a section is not a standard square, so corner interpolation
    would misplace its LSDs (partial sections, jogs, odd survey shapes)."""
    return abs(ring_area_sections(ring) - 1) > 0.03 or centroid_offset_m(ring) > 15

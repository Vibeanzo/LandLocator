/**
 * Alberta Township System grid (ATS v4.1, Government of Alberta, Open Government Licence - Alberta).
 * Built by tools/build_data.py into a compact columnar binary:
 *   "LLG1" u32 nSections u32 nPoints
 *   sections: key u32[], swLat i32[], swLon i32[] (1e-6 deg),
 *             seLat, seLon, nwLat, nwLon, neLat, neLon i16[] (1e-5 deg from SW), irregular u8[]
 *   points:   key u32[] (sectionKey*32 + code), lat i32[], lon i32[]
 *             code 0 = section centroid, 1-16 = LSD, 17-20 = NE, NW, SE, SW quarter
 */
export type LonLat = [number, number];

export interface AbSection {
  corners: { sw: LonLat; se: LonLat; nw: LonLat; ne: LonLat };
  irregular: boolean;
}

export const QUARTER_CODE = { NE: 17, NW: 18, SE: 19, SW: 20 } as const;

export const sectionKey = (mer: number, twp: number, rge: number, sec: number) =>
  ((mer << 24) | (twp << 16) | (rge << 8) | sec) >>> 0;

function search(keys: Uint32Array, k: number): number {
  let lo = 0, hi = keys.length - 1;
  while (lo <= hi) {
    const mid = (lo + hi) >>> 1;
    const v = keys[mid];
    if (v === k) return mid;
    if (v < k) lo = mid + 1; else hi = mid - 1;
  }
  return -1;
}

export class AbGrid {
  private keys: Uint32Array; private swLat: Int32Array; private swLon: Int32Array;
  private d: Int16Array[]; private irr: Uint8Array;
  private pKeys: Uint32Array; private pLat: Int32Array; private pLon: Int32Array;

  constructor(buf: ArrayBuffer) {
    const dv = new DataView(buf);
    const magic = String.fromCharCode(...new Uint8Array(buf, 0, 4));
    if (magic !== 'LLG1') throw new Error('Alberta grid data is damaged.');
    const n = dv.getUint32(4, true), np = dv.getUint32(8, true);
    let o = 12;
    // Copy out each column so typed arrays are aligned regardless of offsets.
    const take = <T>(Ctor: { new (b: ArrayBuffer): T; BYTES_PER_ELEMENT: number }, count: number): T => {
      const bytes = count * Ctor.BYTES_PER_ELEMENT;
      const arr = new Ctor(buf.slice(o, o + bytes));
      o += bytes;
      return arr;
    };
    this.keys = take(Uint32Array, n);
    this.swLat = take(Int32Array, n);
    this.swLon = take(Int32Array, n);
    this.d = Array.from({ length: 6 }, () => take(Int16Array, n));
    this.irr = take(Uint8Array, n);
    this.pKeys = take(Uint32Array, np);
    this.pLat = take(Int32Array, np);
    this.pLon = take(Int32Array, np);
  }

  get sectionCount() { return this.keys.length; }

  section(mer: number, twp: number, rge: number, sec: number): AbSection | null {
    const i = search(this.keys, sectionKey(mer, twp, rge, sec));
    if (i < 0) return null;
    const lat = this.swLat[i] / 1e6, lon = this.swLon[i] / 1e6;
    const at = (a: number, b: number): LonLat => [lon + this.d[b][i] / 1e5, lat + this.d[a][i] / 1e5];
    return {
      corners: { sw: [lon, lat], se: at(0, 1), nw: at(2, 3), ne: at(4, 5) },
      irregular: this.irr[i] === 1,
    };
  }

  /** Exact centroid stored for irregular sections (code: 0 section, 1-16 LSD, 17-20 quarter). */
  point(mer: number, twp: number, rge: number, sec: number, code: number): LonLat | null {
    const i = search(this.pKeys, sectionKey(mer, twp, rge, sec) * 32 + code);
    return i < 0 ? null : [this.pLon[i] / 1e6, this.pLat[i] / 1e6];
  }
}

export function bilinear(c: AbSection['corners'], u: number, v: number): LonLat {
  const { sw, se, nw, ne } = c;
  return [
    (1 - u) * (1 - v) * sw[0] + u * (1 - v) * se[0] + (1 - u) * v * nw[0] + u * v * ne[0],
    (1 - u) * (1 - v) * sw[1] + u * (1 - v) * se[1] + (1 - u) * v * nw[1] + u * v * ne[1],
  ];
}

export async function gunzip(buf: ArrayBuffer): Promise<ArrayBuffer> {
  const stream = new Blob([buf]).stream().pipeThrough(new DecompressionStream('gzip'));
  return new Response(stream).arrayBuffer();
}

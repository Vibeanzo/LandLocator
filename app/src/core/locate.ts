/** Turns a land description into coordinates, an outline and an honest accuracy note. */
import { AbGrid, bilinear, QUARTER_CODE, type LonLat } from './abgrid';
import { SkCalibration, type Offset } from './skcalib';
import { theoryPoint } from './theory';
import { sectionBox } from './grid';
import type { LandDescription } from './parse';

export type Accuracy = 'survey' | 'good' | 'fair' | 'approximate';

export interface Location {
  lat: number;
  lon: number;
  /** Boundary of the LSD, quarter or section as [lat, lon] pairs, when known. */
  outline: [number, number][] | null;
  accuracy: Accuracy;
  accuracyText: string;
  region: string;
  source: string;
}

export type LocateResult = { ok: true; value: Location } | { ok: false; error: string };

const AB_SOURCE = 'Alberta Township System survey data (Government of Alberta)';
const SK_SOURCE = 'Survey grid calculated and corrected with Saskatchewan well locations';

function region(d: LandDescription, off: Offset | null): string {
  if (d.mer >= 4) return d.mer === 6 && d.twp >= 70 && d.rge >= 13 ? 'Alberta or B.C.' : 'Alberta';
  if (!off) return d.mer === 1 ? 'Manitoba' : 'Saskatchewan';
  // East of the 2nd meridian the border wanders; Saskatchewan wells nearby settle it.
  if (d.mer === 1 && off.quality === 2) return 'Manitoba';
  return 'Saskatchewan';
}

const toLatLon = (p: LonLat): [number, number] => [p[1], p[0]];

export class Locator {
  constructor(private ab: AbGrid, private sk: SkCalibration) {}

  locate(d: LandDescription): LocateResult {
    if (d.mer >= 4) {
      const r = this.locateAb(d);
      if (r) return r;
    }
    return this.locateTheory(d);
  }

  private locateAb(d: LandDescription): LocateResult | null {
    const s = this.ab.section(d.mer, d.twp, d.rge, d.sec);
    if (!s) {
      if (d.mer === 6) return null; // B.C. Peace River block: fall back to the calculated grid
      return { ok: false, error: `Section ${d.sec}, township ${d.twp}, range ${d.rge} W${d.mer} isn't in Alberta's survey grid. Check the numbers.` };
    }
    const base = { accuracy: 'survey' as const, accuracyText: 'Within 10 m', region: 'Alberta', source: AB_SOURCE };
    if (s.irregular) {
      const code = d.kind === 'lsd' ? d.lsd! : d.kind === 'quarter' ? QUARTER_CODE[d.quarter!] : 0;
      const p = this.ab.point(d.mer, d.twp, d.rge, d.sec, code);
      if (!p) {
        const what = d.kind === 'lsd' ? `LSD ${d.lsd}` : `The ${d.quarter} quarter`;
        return { ok: false, error: `${what} doesn't exist in section ${d.sec}: it's a partial section. Try another LSD or the whole section.` };
      }
      const outline = d.kind === 'section'
        ? [s.corners.sw, s.corners.se, s.corners.ne, s.corners.nw].map(toLatLon) : null;
      return { ok: true, value: { lat: p[1], lon: p[0], outline, ...base } };
    }
    const b = sectionBox(d);
    const [lon, lat] = bilinear(s.corners, (b.u0 + b.u1) / 2, (b.v0 + b.v1) / 2);
    const outline = [[b.u0, b.v0], [b.u1, b.v0], [b.u1, b.v1], [b.u0, b.v1]]
      .map(([u, v]) => toLatLon(bilinear(s.corners, u, v)));
    return { ok: true, value: { lat, lon, outline, ...base } };
  }

  private locateTheory(d: LandDescription): LocateResult {
    const off = this.sk.offset(d.mer, d.twp, d.rge);
    const reg = region(d, off);
    let dx = 0, dy = 0, accuracy: Accuracy = 'approximate';
    let accuracyText = 'Approximate. May be off by 500 m or more';
    if (off && reg === 'Saskatchewan') {
      dx = off.dx; dy = off.dy;
      if (off.quality === 0) { accuracy = 'good'; accuracyText = 'Within about 100 m'; }
      else if (off.quality === 1) { accuracy = 'fair'; accuracyText = 'Within about 250 m'; }
    }
    const b = sectionBox(d);
    const pt = (u: number, v: number): [number, number] => {
      const [lon, lat] = theoryPoint(d.mer, d.twp, d.rge, d.sec, u, v);
      return [lat + dy / 111320, lon + dx / (111320 * Math.cos((lat * Math.PI) / 180))];
    };
    const [lat, lon] = pt((b.u0 + b.u1) / 2, (b.v0 + b.v1) / 2);
    const outline = [[b.u0, b.v0], [b.u1, b.v0], [b.u1, b.v1], [b.u0, b.v1]].map(([u, v]) => pt(u, v));
    const source = reg === 'Saskatchewan' ? SK_SOURCE : 'Survey grid calculated from the standard township layout';
    return { ok: true, value: { lat, lon, outline, accuracy, accuracyText, region: reg, source } };
  }
}

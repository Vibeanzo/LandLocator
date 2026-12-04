/**
 * Theoretical Dominion Land Survey grid on the WGS84 ellipsoid.
 * Mirrors tools/dls_theory.py (checked by theory.test.ts against its fixtures).
 *
 * Townships are H metres tall measured north from 49 deg N along the meridian.
 * Ranges are W metres wide, measured west from the principal meridian along the
 * governing base line (south edge of townships 1, 5, 9, ...) and run true north
 * from there, so they jog at each correction line.
 */
import { sectionCell } from './grid';

const A = 6378137.0;
const F = 1 / 298.257223563;
const E2 = F * (2 - F);
const CHAIN = 20.1168;
export const H = 483 * CHAIN;
export const W = 486 * CHAIN;
export const MERIDIANS: Record<number, number> = { 1: 97.457892, 2: 102, 3: 106, 4: 110, 5: 114, 6: 118 };
const LAT0 = (49 * Math.PI) / 180;
const DEG = 180 / Math.PI;

const m = (phi: number) => (A * (1 - E2)) / Math.pow(1 - E2 * Math.sin(phi) ** 2, 1.5);

function arc(phi1: number, steps = 16): number {
  const h = (phi1 - LAT0) / steps;
  let s = m(LAT0) + m(phi1);
  for (let i = 1; i < steps; i++) s += (i % 2 ? 4 : 2) * m(LAT0 + i * h);
  return (s * h) / 3;
}

export function latAt(dist: number): number {
  let phi = LAT0 + dist / m(LAT0);
  for (let i = 0; i < 4; i++) phi -= (arc(phi) - dist) / m(phi);
  return phi * DEG;
}

const parallelRadius = (phi: number) => (A / Math.sqrt(1 - E2 * Math.sin(phi) ** 2)) * Math.cos(phi);

/** [lon, lat] of fraction (u from west, v from south) inside a section. */
export function theoryPoint(mer: number, twp: number, rge: number, sec: number, u: number, v: number): [number, number] {
  const { row, col } = sectionCell(sec);
  const base = Math.floor((twp + 1) / 4);
  const baseLat = latAt(4 * base * H) / DEG;
  const rp = parallelRadius(baseLat);
  const fromEast = 5 - col + (1 - u);
  const distW = (rge - 1 + fromEast / 6) * W;
  const lon = -(MERIDIANS[mer] + (distW / rp) * DEG);
  const lat = latAt((twp - 1 + (row + v) / 6) * H);
  return [lon, lat];
}

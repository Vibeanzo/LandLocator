import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { AbGrid } from '../src/core/abgrid';
import { SkCalibration } from '../src/core/skcalib';
import { Locator } from '../src/core/locate';

const data = (f: string) => new URL(`../public/data/${f}`, import.meta.url);

export function loadLocator() {
  const raw = gunzipSync(readFileSync(data('ab-grid.bin.gz')));
  const ab = new AbGrid(raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.byteLength));
  const sk = new SkCalibration(JSON.parse(readFileSync(data('sk-calibration.json'), 'utf8')));
  return { ab, sk, locator: new Locator(ab, sk) };
}

export function distM(lat1: number, lon1: number, lat2: number, lon2: number) {
  const k = Math.cos((lat1 * Math.PI) / 180);
  return Math.hypot((lon1 - lon2) * k * 111320, (lat1 - lat2) * 111320);
}

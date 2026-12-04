import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { parse } from '../src/core/parse';
import { theoryPoint } from '../src/core/theory';
import { loadLocator, distM } from './helpers';

const { ab, locator } = loadLocator();
const locate = (s: string) => {
  const p = parse(s); if (!p.ok) throw new Error(p.error);
  return locator.locate(p.value);
};
const json = (f: string) => JSON.parse(readFileSync(new URL(`./fixtures/${f}`, import.meta.url), 'utf8'));

describe('theory matches the Python reference', () => {
  for (const c of json('theory-fixtures.json')) {
    it(`${c.m}/${c.twp}/${c.rge}/${c.sec}`, () => {
      const [lon, lat] = theoryPoint(c.m, c.twp, c.rge, c.sec, c.u, c.v);
      expect(distM(lat, lon, c.lat, c.lon)).toBeLessThan(0.5);
    });
  }
});

describe('Alberta', () => {
  it('loads every section', () => expect(ab.sectionCount).toBe(252578));

  for (const s of json('ab-official-samples.json')) {
    it(`${s.input} lands within 25 m of the official LSD centre`, () => {
      const r = locate(s.input);
      expect(r.ok).toBe(true);
      if (r.ok) {
        expect(distM(r.value.lat, r.value.lon, s.lat, s.lon)).toBeLessThan(25);
        expect(r.value.accuracy).toBe('survey');
      }
    });
  }

  it('gives an outline for regular sections', () => {
    const r = locate('NE-30-050-01W4');
    expect(r.ok && r.value.outline?.length).toBe(4);
  });

  it('rejects ranges that do not exist', () => {
    const r = locate('01-01-001-31W4');
    expect(r.ok).toBe(false);
  });
});

describe('Saskatchewan', () => {
  it('locates a calibrated township near real wells', () => {
    // Well surface location 06-01-050-05W2 at 53.285746, -102.600092 (Sask. Energy and Resources).
    // Across all 94k wells the median miss is ~75 m; this particular well sits ~380 m away,
    // so the bound here is a sanity check, not the typical accuracy.
    const r = locate('06-01-050-05W2');
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect(r.value.region).toBe('Saskatchewan');
      expect(distM(r.value.lat, r.value.lon, 53.285746, -102.600092)).toBeLessThan(500);
      expect(['good', 'fair']).toContain(r.value.accuracy);
    }
  });

  it('flags remote townships as approximate', () => {
    const r = locate('01-01-120-10W3');
    expect(r.ok && r.value.accuracy).toBe('approximate');
  });
});

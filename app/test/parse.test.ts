import { describe, expect, it } from 'vitest';
import { parse, format, describe as say } from '../src/core/parse';

const ok = (s: string) => { const r = parse(s); if (!r.ok) throw new Error(r.error); return r.value; };

describe('parse', () => {
  it.each([
    ['01-30-050-01W4', '01-30-050-01W4'],
    ['1-30-50-1 W4', '01-30-050-01W4'],
    ['1-30-50-1-W4M', '01-30-050-01W4'],
    ['lsd 1 sec 30 twp 50 rge 1 w4', '01-30-050-01W4'],
    ['100/01-30-050-01W4/00', '01-30-050-01W4'],
    ['1-30-50-1-4', '01-30-050-01W4'],
    ['01 30 050 01 W 4th', '01-30-050-01W4'],
    ['NE-14-047-22W3', 'NE-14-047-22W3'],
    ['ne 14-47-22-w3', 'NE-14-047-22W3'],
    ['N.E. 1/4 14-47-22 W3M', 'NE-14-047-22W3'],
    ['SW14-47-22W3', 'SW-14-047-22W3'],
    ['14-47-22-W3', '14-047-22W3'],
  ])('%s -> %s', (input, expected) => {
    expect(format(ok(input))).toBe(expected);
  });

  it.each([
    ['', 'Type a land'],
    ['01-30-050-01', 'meridian'],
    ['17-30-050-01W4', 'LSD must be'],
    ['01-37-050-01W4', 'Section must be'],
    ['01-30-050-01W7', 'W1 to W6'],
    ['hello', 'Use numbers'],
    ['30-050W4', 'Expected'],
  ])('rejects %j', (input, msg) => {
    const r = parse(input);
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.error).toContain(msg);
  });

  it('describes in plain words', () => {
    expect(say(ok('01-30-050-01W4'))).toBe('LSD 1 of section 30, township 50, range 1, west of the 4th meridian');
    expect(say(ok('NE-14-047-22W3'))).toBe('North-east quarter of section 14, township 47, range 22, west of the 3rd meridian');
  });
});

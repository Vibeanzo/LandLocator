/** Parsing of Dominion Land Survey land descriptions as people type them. */

export type Quarter = 'NE' | 'NW' | 'SE' | 'SW';

export interface LandDescription {
  kind: 'lsd' | 'quarter' | 'section';
  lsd?: number;
  quarter?: Quarter;
  sec: number;
  twp: number;
  rge: number;
  mer: number;
}

export type ParseResult = { ok: true; value: LandDescription } | { ok: false; error: string };

const pad = (n: number, w: number) => String(n).padStart(w, '0');

/** Canonical text, e.g. "01-30-050-01W4" or "NE-30-050-01W4". */
export function format(d: LandDescription): string {
  const tail = `${pad(d.sec, 2)}-${pad(d.twp, 3)}-${pad(d.rge, 2)}W${d.mer}`;
  if (d.kind === 'lsd') return `${pad(d.lsd!, 2)}-${tail}`;
  if (d.kind === 'quarter') return `${d.quarter}-${tail}`;
  return tail;
}

/** Plain-language reading, e.g. "LSD 1 of section 30, township 50, range 1, west of the 4th meridian". */
export function describe(d: LandDescription): string {
  const ord = ['', '1st', '2nd', '3rd', '4th', '5th', '6th'][d.mer];
  const rest = `section ${d.sec}, township ${d.twp}, range ${d.rge}, west of the ${ord} meridian`;
  if (d.kind === 'lsd') return `LSD ${d.lsd} of ${rest}`;
  if (d.kind === 'quarter') return `${quarterName(d.quarter!)} quarter of ${rest}`;
  return rest.charAt(0).toUpperCase() + rest.slice(1);
}

export function quarterName(q: Quarter): string {
  return { NE: 'North-east', NW: 'North-west', SE: 'South-east', SW: 'South-west' }[q];
}

export function parse(input: string): ParseResult {
  let s = input.toUpperCase().trim();
  if (!s) return { ok: false, error: 'Type a land description, like 01-30-050-01W4.' };

  // Well identifiers (UWI) such as 100/01-30-050-01W4/00: keep the land part.
  s = s.replace(/^[0-9A-Z]{3}\s*\/\s*/, '').replace(/\s*\/\s*\d{1,2}\s*$/, '');
  // Drop words people add, and the "1/4" in "NE 1/4".
  s = s.replace(/\b(L\.?S\.?D\.?|LSD|LEGAL SUBDIVISION|SEC(TION)?|TWP|TOWNSHIP|RGE|RANGE|QTR|QUARTER|OF|THE|MERIDIAN)\b/g, ' ');
  s = s.replace(/1\/4/g, ' ').replace(/\bN\.?\s?E\.?\b/g, 'NE').replace(/\bN\.?\s?W\.?\b/g, 'NW')
       .replace(/\bS\.?\s?E\.?\b/g, 'SE').replace(/\bS\.?\s?W\.?\b/g, 'SW');

  let quarter: Quarter | undefined;
  const q = s.match(/(^|[^A-Z])(NE|NW|SE|SW)(?![A-Z])/);
  if (q) {
    quarter = q[2] as Quarter;
    s = s.slice(0, q.index! + q[1].length) + ' ' + s.slice(q.index! + q[0].length);
  }

  let mer: number | undefined;
  const m = s.match(/W\s*-?\s*(\d)(\s*TH)?\s*M?(?![0-9])/);
  if (m) {
    mer = Number(m[1]);
    s = s.slice(0, m.index!) + ' ' + s.slice(m.index! + m[0].length);
  }
  if (/[A-Z]/.test(s)) return { ok: false, error: 'Use numbers, a quarter (NE, NW, SE, SW) and a meridian like W4.' };

  const nums = (s.match(/\d+/g) ?? []).map(Number);
  if (mer === undefined && nums.length >= 4 && nums[nums.length - 1] >= 1 && nums[nums.length - 1] <= 6) {
    // "1-30-50-1-4": a trailing meridian without the W
    if (nums.length === 5 || (quarter && nums.length === 4)) mer = nums.pop();
  }
  if (mer === undefined) return { ok: false, error: 'Add the meridian at the end, like W4 or W3.' };
  if (mer < 1 || mer > 6) return { ok: false, error: 'The meridian must be W1 to W6.' };

  let d: LandDescription;
  if (nums.length === 4 && !quarter) {
    d = { kind: 'lsd', lsd: nums[0], sec: nums[1], twp: nums[2], rge: nums[3], mer };
  } else if (nums.length === 3) {
    d = quarter ? { kind: 'quarter', quarter, sec: nums[0], twp: nums[1], rge: nums[2], mer }
                : { kind: 'section', sec: nums[0], twp: nums[1], rge: nums[2], mer };
  } else {
    return { ok: false, error: 'Expected LSD-section-township-range and meridian, like 01-30-050-01W4.' };
  }
  if (d.lsd !== undefined && (d.lsd < 1 || d.lsd > 16)) return { ok: false, error: 'LSD must be 1 to 16.' };
  if (d.sec < 1 || d.sec > 36) return { ok: false, error: 'Section must be 1 to 36.' };
  if (d.twp < 1 || d.twp > 126) return { ok: false, error: 'Township must be 1 to 126.' };
  if (d.rge < 1 || d.rge > 34) return { ok: false, error: 'Range must be 1 to 34.' };
  return { ok: true, value: d };
}

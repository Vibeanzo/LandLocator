/** Positions of sections, quarters and LSDs inside their parent square. */
import type { LandDescription, Quarter } from './parse';

/** Section's cell in a township: row 0 = south, col 0 = west. Sections snake from the SE corner. */
export function sectionCell(sec: number): { row: number; col: number } {
  const row = Math.floor((sec - 1) / 6);
  const k = (sec - 1) % 6;
  const colFromEast = row % 2 === 0 ? k : 5 - k;
  return { row, col: 5 - colFromEast };
}

/** LSD's cell in a section: row 0 = south, col 0 = west. LSDs snake from the SE corner. */
export function lsdCell(lsd: number): { row: number; col: number } {
  const row = Math.floor((lsd - 1) / 4);
  const k = (lsd - 1) % 4;
  return { row, col: row % 2 === 0 ? 3 - k : k };
}

export const QUARTER_CELL: Record<Quarter, { row: number; col: number }> = {
  SW: { row: 0, col: 0 }, SE: { row: 0, col: 1 }, NW: { row: 1, col: 0 }, NE: { row: 1, col: 1 },
};

/** The part of a section a description covers, as fractions (u from west, v from south). */
export function sectionBox(d: LandDescription): { u0: number; v0: number; u1: number; v1: number } {
  if (d.kind === 'lsd') {
    const c = lsdCell(d.lsd!);
    return { u0: c.col / 4, v0: c.row / 4, u1: (c.col + 1) / 4, v1: (c.row + 1) / 4 };
  }
  if (d.kind === 'quarter') {
    const c = QUARTER_CELL[d.quarter!];
    return { u0: c.col / 2, v0: c.row / 2, u1: (c.col + 1) / 2, v1: (c.row + 1) / 2 };
  }
  return { u0: 0, v0: 0, u1: 1, v1: 1 };
}

/** Numbers laid out as they appear on a township map, north row first. */
export const TOWNSHIP_ROWS = [5, 4, 3, 2, 1, 0].map((row) =>
  Array.from({ length: 6 }, (_, col) => {
    for (let s = 1; s <= 36; s++) { const c = sectionCell(s); if (c.row === row && c.col === col) return s; }
    return 0;
  }));

export const SECTION_ROWS = [3, 2, 1, 0].map((row) =>
  Array.from({ length: 4 }, (_, col) => {
    for (let l = 1; l <= 16; l++) { const c = lsdCell(l); if (c.row === row && c.col === col) return l; }
    return 0;
  }));

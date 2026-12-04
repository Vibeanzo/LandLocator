import { describe, expect, it } from 'vitest';
import { TOWNSHIP_ROWS, SECTION_ROWS } from '../src/core/grid';

describe('grid layout', () => {
  it('numbers sections the way township maps do', () => {
    expect(TOWNSHIP_ROWS[0]).toEqual([31, 32, 33, 34, 35, 36]);
    expect(TOWNSHIP_ROWS[1]).toEqual([30, 29, 28, 27, 26, 25]);
    expect(TOWNSHIP_ROWS[5]).toEqual([6, 5, 4, 3, 2, 1]);
  });
  it('numbers LSDs the way section maps do', () => {
    expect(SECTION_ROWS).toEqual([[13, 14, 15, 16], [12, 11, 10, 9], [5, 6, 7, 8], [4, 3, 2, 1]]);
  });
});

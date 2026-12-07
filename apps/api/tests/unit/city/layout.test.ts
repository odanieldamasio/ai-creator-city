import { describe, expect, it } from 'vitest';
import { layoutColumns, plotToGrid } from '../../../src/modules/city/domain/layout.js';

describe('city layout v1', () => {
  it('has a fixed column count', () => {
    expect(layoutColumns(1)).toBe(10);
  });

  it('fills plots row by row', () => {
    expect(plotToGrid(0, 1)).toEqual({ column: 0, row: 0 });
    expect(plotToGrid(9, 1)).toEqual({ column: 9, row: 0 });
    expect(plotToGrid(10, 1)).toEqual({ column: 0, row: 1 });
    expect(plotToGrid(99, 1)).toEqual({ column: 9, row: 9 });
  });

  it('is deterministic and gives every plot its own position', () => {
    const positions = new Set<string>();
    for (let plot = 0; plot < 200; plot += 1) {
      const first = plotToGrid(plot, 1);
      expect(plotToGrid(plot, 1)).toEqual(first);
      positions.add(`${first.column},${first.row}`);
    }
    expect(positions.size).toBe(200);
  });

  it.each([-1, 1.5, Number.NaN])('rejects plot index %s', (plot) => {
    expect(() => plotToGrid(plot, 1)).toThrow(RangeError);
  });

  it('rejects unknown layout versions', () => {
    expect(() => plotToGrid(0, 2)).toThrow(RangeError);
  });
});

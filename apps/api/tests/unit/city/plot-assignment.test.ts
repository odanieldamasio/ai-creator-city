import { describe, expect, it } from 'vitest';
import { lowestFreePlot } from '../../../src/modules/city/domain/plot-assignment.js';

describe('lowestFreePlot', () => {
  it('starts at plot 0', () => {
    expect(lowestFreePlot([])).toBe(0);
  });

  it('takes the lowest gap', () => {
    expect(lowestFreePlot([0, 1, 3])).toBe(2);
    expect(lowestFreePlot([1, 2])).toBe(0);
  });

  it('keeps plots of archived companies reserved, since their buildings remain', () => {
    // Plots 0–2 belong to companies of any status, archived ones included.
    expect(lowestFreePlot([0, 1, 2])).toBe(3);
  });

  it('has no maximum', () => {
    expect(lowestFreePlot(Array.from({ length: 150 }, (_, i) => i))).toBe(150);
  });
});

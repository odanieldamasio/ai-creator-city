import type { City } from '@ai-creator-city/contracts';
import { describe, expect, it } from 'vitest';
import { toCityViewModel } from './view-model';

const emptyCity: City = {
  layout: { version: 1, columns: 10 },
  buildings: [],
  overview: {
    companies: { active: 0, paused: 0, archived: 3 },
    production: { status: 'unavailable' },
  },
};

describe('toCityViewModel', () => {
  it('maps loading and error states', () => {
    expect(toCityViewModel({ status: 'pending' }).state).toBe('loading');
    expect(toCityViewModel({ status: 'error' }).state).toBe('error');
  });

  it('is empty when there are no active or paused companies, even with archived ones', () => {
    expect(toCityViewModel({ status: 'success', data: emptyCity })).toEqual({
      layout: { version: 1, columns: 10 },
      buildings: [],
      state: 'empty',
    });
  });

  it('derives grid positions and pt-BR labels, in reading order', () => {
    const city: City = {
      ...emptyCity,
      buildings: [
        { companyId: 'b', name: 'Canal B', status: 'PAUSED', plotIndex: 12, variantId: 'default' },
        { companyId: 'a', name: 'Canal A', status: 'ACTIVE', plotIndex: 3, variantId: 'tower' },
      ],
    };
    const model = toCityViewModel({ status: 'success', data: city });
    expect(model.state).toBe('ready');
    expect(model.buildings).toEqual([
      {
        companyId: 'a',
        name: 'Canal A',
        statusLabel: 'Ativa',
        label: 'Canal A, Ativa',
        status: 'ACTIVE',
        plot: { column: 3, row: 0 },
        variantId: 'tower',
      },
      {
        companyId: 'b',
        name: 'Canal B',
        statusLabel: 'Pausada',
        label: 'Canal B, Pausada',
        status: 'PAUSED',
        plot: { column: 2, row: 1 },
        variantId: 'default',
      },
    ]);
  });
});

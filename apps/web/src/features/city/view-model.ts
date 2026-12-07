import type { City } from '@ai-creator-city/contracts';
import { messages } from '@/i18n/messages';

/**
 * The only input of the city renderer (contracts/city-view-model.md). Built from the stored city
 * returned by `GET /api/city`; the renderer never fetches data or decides what is visible.
 */
export interface CityViewModel {
  readonly layout: { readonly version: number; readonly columns: number };
  readonly buildings: readonly BuildingViewModel[];
  readonly state: 'loading' | 'ready' | 'empty' | 'error';
}

export interface BuildingViewModel {
  /** Used only to emit selection events. */
  readonly companyId: string;
  /** Accessible name: "<company name>, <Ativa|Pausada>". */
  readonly label: string;
  readonly name: string;
  readonly statusLabel: string;
  readonly status: 'ACTIVE' | 'PAUSED';
  readonly plot: { readonly column: number; readonly row: number };
  readonly variantId: string;
}

export type CityQueryState =
  | { readonly status: 'pending' }
  | { readonly status: 'error' }
  | { readonly status: 'success'; readonly data: City };

const NO_LAYOUT = { version: 1, columns: 1 } as const;

export function toCityViewModel(query: CityQueryState): CityViewModel {
  if (query.status === 'pending') return { layout: NO_LAYOUT, buildings: [], state: 'loading' };
  if (query.status === 'error') return { layout: NO_LAYOUT, buildings: [], state: 'error' };

  const { layout, buildings } = query.data;
  const mapped = buildings
    .map((building): BuildingViewModel => {
      const statusLabel = messages.city.status[building.status];
      return {
        companyId: building.companyId,
        name: building.name,
        statusLabel,
        label: messages.city.buildingLabel(building.name, statusLabel),
        status: building.status,
        // Plots are numbered row by row (API layout function, research R10).
        plot: {
          column: building.plotIndex % layout.columns,
          row: Math.floor(building.plotIndex / layout.columns),
        },
        variantId: building.variantId,
      };
    })
    .sort((a, b) => a.plot.row - b.plot.row || a.plot.column - b.plot.column);

  return {
    layout: { version: layout.version, columns: layout.columns },
    buildings: mapped,
    state: mapped.length === 0 ? 'empty' : 'ready',
  };
}

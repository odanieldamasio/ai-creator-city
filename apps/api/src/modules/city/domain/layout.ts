/**
 * City layout (research R10, data-model.md `Building.plotIndex`, `City.layoutVersion`): plots are
 * numbered row by row on a grid with a fixed column count. Grid positions are derived, never
 * stored, so a layout version can change how plots are drawn without moving companies.
 */

export interface GridPosition {
  readonly column: number;
  readonly row: number;
}

/** Column count of each layout version. Version 1 fits the 100-company target in a 10×10 grid. */
export const LAYOUT_COLUMNS: Readonly<Record<number, number>> = { 1: 10 };

export const CURRENT_LAYOUT_VERSION = 1;

export function layoutColumns(layoutVersion: number): number {
  const columns = LAYOUT_COLUMNS[layoutVersion];
  if (columns === undefined) throw new RangeError(`Unknown city layout version ${layoutVersion}`);
  return columns;
}

export function plotToGrid(plotIndex: number, layoutVersion: number): GridPosition {
  if (!Number.isInteger(plotIndex) || plotIndex < 0) {
    throw new RangeError(`Invalid plot index ${plotIndex}`);
  }
  const columns = layoutColumns(layoutVersion);
  return { column: plotIndex % columns, row: Math.floor(plotIndex / columns) };
}

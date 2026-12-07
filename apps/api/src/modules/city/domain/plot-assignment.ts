/**
 * Plot of a new building (research R10, spec FR-011): the lowest index no building of the city
 * uses. Archived companies keep their building, so their plots stay taken and a restored company
 * returns to the same place.
 */
export function lowestFreePlot(usedPlots: Iterable<number>): number {
  const used = new Set(usedPlots);
  let plot = 0;
  while (used.has(plot)) plot += 1;
  return plot;
}

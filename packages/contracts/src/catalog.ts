/**
 * Predefined visual choices (data-model.md `Company.brandThemeId`, `Building.variantId`). The ids
 * are stored, so they never change once published; new entries may be added. Display names live
 * in the web app's messages module (FR-042). Every building variant has a sprite at
 * `apps/web/public/sprites/buildings/<id>.png`.
 */

export const BRAND_THEME_IDS = ['default', 'ocean', 'forest', 'sunset'] as const;
export type BrandThemeId = (typeof BRAND_THEME_IDS)[number];
export const DEFAULT_BRAND_THEME_ID: BrandThemeId = 'default';

export const BUILDING_VARIANT_IDS = ['default', 'tower', 'studio'] as const;
export type BuildingVariantId = (typeof BUILDING_VARIANT_IDS)[number];

/**
 * Variant given to a building whose owner did not choose one: variants take turns by plot, so
 * neighbors differ. Names, not variants, tell companies apart (FR-010).
 */
export function automaticBuildingVariant(plotIndex: number): BuildingVariantId {
  return BUILDING_VARIANT_IDS[plotIndex % BUILDING_VARIANT_IDS.length] ?? 'default';
}

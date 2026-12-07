import { z } from 'zod';

/** City contracts (contracts/openapi.yaml `GET /city`). */

export const companyStatusSchema = z.enum(['ACTIVE', 'PAUSED', 'ARCHIVED']);
export type CompanyStatus = z.infer<typeof companyStatusSchema>;

/** Predefined visual ids; the final lists come with the pixel-art assets. */
export const visualIdSchema = z.string().regex(/^[a-z0-9-]{1,40}$/);

export const cityBuildingSchema = z.object({
  companyId: z.uuid(),
  name: z.string(),
  /** Archived companies are never buildings (FR-007). */
  status: z.enum(['ACTIVE', 'PAUSED']),
  plotIndex: z.number().int().min(0),
  variantId: visualIdSchema,
});
export type CityBuilding = z.infer<typeof cityBuildingSchema>;

export const citySchema = z.object({
  layout: z.object({
    version: z.number().int().min(1),
    columns: z.number().int().min(1),
  }),
  buildings: z.array(cityBuildingSchema),
  overview: z.object({
    companies: z.object({
      active: z.number().int().min(0),
      paused: z.number().int().min(0),
      archived: z.number().int().min(0),
    }),
    /** Production metrics do not exist in this feature (FR-032). */
    production: z.object({ status: z.literal('unavailable') }),
  }),
});
export type City = z.infer<typeof citySchema>;

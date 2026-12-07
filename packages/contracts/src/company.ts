import { z } from 'zod';
import { BRAND_THEME_IDS, BUILDING_VARIANT_IDS } from './catalog.js';
import { companyStatusSchema } from './city.js';
import { cursorPageQuerySchema } from './common.js';

/**
 * Company contracts (data-model.md `Company`, contracts/openapi.yaml `Company*`). The web form and
 * the API validate with these same schemas (FR-014). Text is trimmed before validation, and an
 * optional text left blank is stored as `null`.
 */

export const COMPANY_NAME_MIN = 2;
export const COMPANY_NAME_MAX = 80;
export const CONTENT_FORMATS_MAX = 10;

export const PRIMARY_PLATFORMS = [
  'YOUTUBE',
  'INSTAGRAM',
  'TIKTOK',
  'FACEBOOK',
  'X',
  'OTHER',
] as const;
export const primaryPlatformSchema = z.enum(PRIMARY_PLATFORMS);
export type PrimaryPlatform = z.infer<typeof primaryPlatformSchema>;

export const FREQUENCY_PERIODS = ['DAY', 'WEEK', 'MONTH'] as const;
export const frequencyPeriodSchema = z.enum(FREQUENCY_PERIODS);

export const brandThemeIdSchema = z.enum(BRAND_THEME_IDS);
export const buildingVariantIdSchema = z.enum(BUILDING_VARIANT_IDS);

/** A company name as it is stored and shown: surrounding spaces removed. */
export function normalizeCompanyName(name: string): string {
  return name.trim();
}

export const companyNameSchema = z
  .string()
  .transform(normalizeCompanyName)
  .pipe(z.string().min(COMPANY_NAME_MIN).max(COMPANY_NAME_MAX));

/** Optional text: trimmed, blank becomes `null`, at most `max` characters. */
function optionalText(max: number) {
  return z
    .string()
    .nullable()
    .transform((value) => {
      const trimmed = value?.trim() ?? '';
      return trimmed.length === 0 ? null : trimmed;
    })
    .pipe(z.string().max(max).nullable());
}

/** BCP 47 language tag, canonicalized (`pt-br` becomes `pt-BR`). */
export const localeSchema = z
  .string()
  .trim()
  .min(2)
  .max(35)
  .transform((value, context) => {
    try {
      const [canonical] = Intl.getCanonicalLocales(value);
      if (canonical) return canonical;
    } catch {
      // Not a valid tag: reported below.
    }
    context.addIssue({ code: 'custom', message: 'Invalid language tag' });
    return z.NEVER;
  });

/** Formats such as "YouTube Shorts": trimmed, blanks dropped, duplicates (any case) removed. */
export const contentFormatsSchema = z
  .array(z.string().trim().max(40))
  .transform((formats) => {
    const seen = new Set<string>();
    const unique: string[] = [];
    for (const format of formats) {
      const key = format.toLowerCase();
      if (format.length === 0 || seen.has(key)) continue;
      seen.add(key);
      unique.push(format);
    }
    return unique;
  })
  .pipe(z.array(z.string()).max(CONTENT_FORMATS_MAX));

/** Informational only (FR-013): count and period always come together. */
export const publicationObjectivesSchema = z.strictObject({
  targetFrequency: z
    .strictObject({
      count: z.number().int().min(1).max(100),
      period: frequencyPeriodSchema,
    })
    .nullable()
    .optional(),
  notes: optionalText(500).optional(),
});

const brandSchema = z.strictObject({
  displayName: optionalText(80).optional(),
  themeId: brandThemeIdSchema.optional(),
});

const companyFieldShape = {
  name: companyNameSchema,
  description: optionalText(1000),
  brand: brandSchema,
  contentNiche: optionalText(120),
  targetAudience: optionalText(500),
  locale: localeSchema,
  primaryPlatform: primaryPlatformSchema.nullable(),
  contentFormats: contentFormatsSchema,
  publicationObjectives: publicationObjectivesSchema,
  buildingVariantId: buildingVariantIdSchema,
};

export const initialStatusSchema = z.enum(['ACTIVE', 'PAUSED']);

/** `POST /companies`: only the name is required (FR-013, FR-022). */
export const companyCreateSchema = z.strictObject({
  ...companyFieldShape,
  description: companyFieldShape.description.optional(),
  brand: brandSchema.optional(),
  contentNiche: companyFieldShape.contentNiche.optional(),
  targetAudience: companyFieldShape.targetAudience.optional(),
  locale: localeSchema.optional(),
  primaryPlatform: companyFieldShape.primaryPlatform.optional(),
  contentFormats: contentFormatsSchema.optional(),
  publicationObjectives: publicationObjectivesSchema.optional(),
  buildingVariantId: buildingVariantIdSchema.optional(),
  initialStatus: initialStatusSchema.default('ACTIVE'),
});
export type CompanyCreateInput = z.input<typeof companyCreateSchema>;
export type CompanyCreate = z.output<typeof companyCreateSchema>;

/** `PATCH /companies/{id}`: only the fields sent change; `version` guards against stale edits. */
export const companyUpdateSchema = z.strictObject({
  name: companyFieldShape.name.optional(),
  description: companyFieldShape.description.optional(),
  brand: brandSchema.optional(),
  contentNiche: companyFieldShape.contentNiche.optional(),
  targetAudience: companyFieldShape.targetAudience.optional(),
  locale: localeSchema.optional(),
  primaryPlatform: companyFieldShape.primaryPlatform.optional(),
  contentFormats: contentFormatsSchema.optional(),
  publicationObjectives: publicationObjectivesSchema.optional(),
  buildingVariantId: buildingVariantIdSchema.optional(),
  version: z.number().int().min(1),
});
export type CompanyUpdateInput = z.input<typeof companyUpdateSchema>;
export type CompanyUpdate = z.output<typeof companyUpdateSchema>;

const buildingSchema = z.object({
  plotIndex: z.number().int().min(0),
  variantId: z.string(),
});

/** Full company (`GET /companies/{id}`, create and update responses). */
export const companySchema = z.object({
  id: z.uuid(),
  name: z.string(),
  description: z.string().nullable(),
  brand: z.object({ displayName: z.string().nullable(), themeId: z.string() }),
  hasLogo: z.boolean(),
  contentNiche: z.string().nullable(),
  targetAudience: z.string().nullable(),
  locale: z.string(),
  primaryPlatform: primaryPlatformSchema.nullable(),
  contentFormats: z.array(z.string()),
  publicationObjectives: z.object({
    targetFrequency: z.object({ count: z.number(), period: frequencyPeriodSchema }).nullable(),
    notes: z.string().nullable(),
  }),
  status: companyStatusSchema,
  building: buildingSchema,
  version: z.number().int(),
  createdAt: z.iso.datetime(),
  updatedAt: z.iso.datetime(),
  archivedAt: z.iso.datetime().nullable(),
});
export type Company = z.infer<typeof companySchema>;

/** Row of the non-visual company list (FR-012). */
export const companySummarySchema = z.object({
  id: z.uuid(),
  name: z.string(),
  brandDisplayName: z.string().nullable(),
  status: companyStatusSchema,
  hasLogo: z.boolean(),
  building: buildingSchema,
  version: z.number().int(),
  updatedAt: z.iso.datetime(),
});
export type CompanySummary = z.infer<typeof companySummarySchema>;

export const companyPageSchema = z.object({
  items: z.array(companySummarySchema),
  nextCursor: z.string().nullable(),
});
export type CompanyPage = z.infer<typeof companyPageSchema>;

/** `GET /companies` query: `status` is comma-separated, `ACTIVE,PAUSED` by default. */
export const companyListQuerySchema = cursorPageQuerySchema.extend({
  status: z
    .string()
    .optional()
    .transform((value) => (value ?? 'ACTIVE,PAUSED').split(',').map((part) => part.trim()))
    .pipe(z.array(companyStatusSchema).min(1))
    .transform((statuses) => [...new Set(statuses)]),
});
export type CompanyListQuery = z.output<typeof companyListQuerySchema>;

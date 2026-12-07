import { z } from 'zod';

/**
 * Schemas shared by every endpoint (contracts/openapi.yaml `Problem`, cursor pages, uuid params).
 */

/**
 * Problem `type` identifiers (RFC 9457). They are stable identifiers, not links: clients branch
 * on them, so they never change once published.
 */
export const PROBLEM_TYPES = {
  validation: 'urn:ai-creator-city:problem/validation',
  unauthorized: 'urn:ai-creator-city:problem/unauthorized',
  forbidden: 'urn:ai-creator-city:problem/forbidden',
  notFound: 'urn:ai-creator-city:problem/not-found',
  conflict: 'urn:ai-creator-city:problem/conflict',
  tooManyRequests: 'urn:ai-creator-city:problem/too-many-requests',
  payloadTooLarge: 'urn:ai-creator-city:problem/payload-too-large',
  unsupportedMediaType: 'urn:ai-creator-city:problem/unsupported-media-type',
  internal: 'urn:ai-creator-city:problem/internal',
  /** Any HTTP error without a more specific type (RFC 9457 section 4.2.1). */
  generic: 'about:blank',
} as const;

export type ProblemType = (typeof PROBLEM_TYPES)[keyof typeof PROBLEM_TYPES];

export const fieldErrorSchema = z.object({
  /** Dot path of the invalid field, for example `publicationObjectives.targetFrequency.count`. */
  field: z.string(),
  message: z.string(),
});
export type FieldError = z.infer<typeof fieldErrorSchema>;

/** `application/problem+json` body of every error response. */
export const problemSchema = z.object({
  type: z.string(),
  title: z.string(),
  status: z.number().int().min(400).max(599),
  detail: z.string().optional(),
  requestId: z.string().optional(),
  errors: z.array(fieldErrorSchema).optional(),
});
export type Problem = z.infer<typeof problemSchema>;

export const uuidSchema = z.uuid();

/** Path parameters of company-scoped endpoints. */
export const companyIdParamsSchema = z.object({ companyId: uuidSchema });
export type CompanyIdParams = z.infer<typeof companyIdParamsSchema>;

export const PAGE_LIMIT_DEFAULT = 50;
export const PAGE_LIMIT_MAX = 100;

/** `cursor` and `limit` query parameters of paginated lists. */
export const cursorPageQuerySchema = z.object({
  cursor: z.string().min(1).max(512).optional(),
  limit: z.coerce.number().int().min(1).max(PAGE_LIMIT_MAX).default(PAGE_LIMIT_DEFAULT),
});
export type CursorPageQuery = z.infer<typeof cursorPageQuerySchema>;

/** A page of `item`s: `nextCursor` is `null` on the last page. */
export function cursorPageSchema<Item extends z.ZodType>(item: Item) {
  return z.object({
    items: z.array(item),
    nextCursor: z.string().nullable(),
  });
}

export interface CursorPage<Item> {
  readonly items: Item[];
  readonly nextCursor: string | null;
}

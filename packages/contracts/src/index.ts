/**
 * Shared request/response contracts for AI Creator City (research R7).
 *
 * Every schema is defined once with Zod here and used by both the API validation pipe and the
 * web forms, so client and server validation always agree (FR-014). Feature schemas are added
 * by later tasks (for example `common.ts` in T020); this entry point re-exports them.
 */
export { z } from 'zod';

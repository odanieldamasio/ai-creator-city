/**
 * Shared request/response contracts for AI Creator City (research R7).
 *
 * Every schema is defined once with Zod here and used by both the API validation pipe and the
 * web forms, so client and server validation always agree (FR-014).
 */
export { z } from 'zod';
export * from './auth.js';
export * from './catalog.js';
export * from './city.js';
export * from './common.js';
export * from './company.js';

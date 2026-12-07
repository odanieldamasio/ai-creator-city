import { z } from 'zod';

/** Sign-in and session contracts (contracts/openapi.yaml `/auth/*`). */

export const loginRequestSchema = z.strictObject({
  email: z.email().max(254),
  password: z.string().min(1).max(256),
});
export type LoginRequest = z.infer<typeof loginRequestSchema>;

export const sessionInfoSchema = z.object({
  account: z.object({
    id: z.uuid(),
    email: z.email(),
    displayName: z.string(),
  }),
});
export type SessionInfo = z.infer<typeof sessionInfoSchema>;

/** Header of a blocked sign-in (`429`): seconds until sign-in is allowed again (FR-040). */
export const RETRY_AFTER_HEADER = 'Retry-After';

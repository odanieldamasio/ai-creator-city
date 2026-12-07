import { createHash, randomBytes } from 'node:crypto';

/** Session lifetime rules (spec FR-040, data-model.md `Session`). */

/** A session ends after this long without use. */
export const SESSION_IDLE_TIMEOUT_MS = 12 * 60 * 60 * 1000;

/** A session ends this long after sign-in, even when it is in use. */
export const SESSION_MAX_LIFETIME_MS = 30 * 24 * 60 * 60 * 1000;

/**
 * `lastSeenAt` is written at most this often, so an active session does not cost a database
 * write per request. The idle timeout is therefore accurate to within one minute.
 */
export const SESSION_TOUCH_INTERVAL_MS = 60 * 1000;

/** Bytes of randomness in a session token (256 bits). */
const SESSION_TOKEN_BYTES = 32;

export interface SessionTimes {
  readonly lastSeenAt: Date;
  readonly expiresAt: Date;
}

/** A random opaque token for the session cookie. Only its hash is ever stored. */
export function generateSessionToken(): string {
  return randomBytes(SESSION_TOKEN_BYTES).toString('base64url');
}

/**
 * The stored form of a token. A fast hash is enough: tokens carry 256 random bits, so they cannot
 * be guessed from the hash, unlike passwords.
 */
export function hashSessionToken(token: string): string {
  return createHash('sha256').update(token, 'utf8').digest('hex');
}

export function sessionExpiresAt(signedInAt: Date): Date {
  return new Date(signedInAt.getTime() + SESSION_MAX_LIFETIME_MS);
}

/** Valid while before its absolute expiry and used within the idle timeout. */
export function isSessionActive(session: SessionTimes, now: Date): boolean {
  return (
    now.getTime() < session.expiresAt.getTime() &&
    now.getTime() - session.lastSeenAt.getTime() < SESSION_IDLE_TIMEOUT_MS
  );
}

export function shouldTouchSession(session: SessionTimes, now: Date): boolean {
  return now.getTime() - session.lastSeenAt.getTime() >= SESSION_TOUCH_INTERVAL_MS;
}

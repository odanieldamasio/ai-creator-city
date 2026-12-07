/**
 * Sign-in blocking (spec FR-040): after 5 failed sign-ins for the same email within 15 minutes,
 * sign-in for that email is blocked for 15 minutes after the fifth failure.
 */

export const SIGN_IN_FAILURE_LIMIT = 5;
export const SIGN_IN_FAILURE_WINDOW_MS = 15 * 60 * 1000;
export const SIGN_IN_BLOCK_DURATION_MS = 15 * 60 * 1000;

/** Trimmed, lower-cased email: the key failures are counted under (data-model.md). */
export function toEmailKey(email: string): string {
  return email.trim().toLowerCase();
}

/**
 * When sign-in is blocked, the time it unblocks; otherwise `null`.
 *
 * `recentFailures` are the latest failure times for one email key, newest first (at least the
 * last `SIGN_IN_FAILURE_LIMIT` of them). Attempts made while blocked are recorded as
 * `SIGN_IN_BLOCKED`, not as failures, so they do not extend the block.
 */
export function signInBlockedUntil(recentFailures: readonly Date[], now: Date): Date | null {
  if (recentFailures.length < SIGN_IN_FAILURE_LIMIT) return null;
  const latest = recentFailures[0];
  const fifthLatest = recentFailures[SIGN_IN_FAILURE_LIMIT - 1];
  if (!latest || !fifthLatest) return null;
  // The five latest failures must fall within one window; the latest of them is the fifth.
  if (latest.getTime() - fifthLatest.getTime() > SIGN_IN_FAILURE_WINDOW_MS) return null;
  const until = new Date(latest.getTime() + SIGN_IN_BLOCK_DURATION_MS);
  return now.getTime() < until.getTime() ? until : null;
}

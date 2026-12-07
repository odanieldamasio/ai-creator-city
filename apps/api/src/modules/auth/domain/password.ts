import { readFileSync } from 'node:fs';
import { type Algorithm, hash, verify } from '@node-rs/argon2';

/**
 * Owner password rules (spec FR-039, data-model.md `Account.passwordHash`): Argon2id hashing,
 * at least 12 characters, and not on the bundled list of commonly used passwords.
 */

export const MIN_PASSWORD_LENGTH = 12;

/**
 * Argon2id parameters: the OWASP Password Storage Cheat Sheet's first recommended setting
 * (19 MiB memory, 2 iterations, 1 lane).
 */
const ARGON2ID_OPTIONS = {
  // `Algorithm` is an ambient const enum, which isolated modules cannot read: 2 is Argon2id.
  algorithm: 2 as Algorithm,
  memoryCost: 19_456,
  timeCost: 2,
  parallelism: 1,
};

/**
 * Lower-cased common passwords of at least 12 characters (shorter ones already fail the length
 * rule). Source and license: COMMON-PASSWORDS-SOURCE.md.
 */
const COMMON_PASSWORDS: ReadonlySet<string> = new Set(
  readFileSync(new URL('./common-passwords.txt', import.meta.url), 'utf8')
    .split('\n')
    .filter((line) => line.length > 0),
);

export type PasswordPolicyResult =
  { readonly ok: true } | { readonly ok: false; readonly reason: 'TOO_SHORT' | 'COMMON' };

export function isCommonPassword(password: string): boolean {
  return COMMON_PASSWORDS.has(password.trim().toLowerCase());
}

/** Checks a new password against FR-039. Length counts characters (code points). */
export function checkPasswordPolicy(password: string): PasswordPolicyResult {
  if ([...password].length < MIN_PASSWORD_LENGTH) return { ok: false, reason: 'TOO_SHORT' };
  if (isCommonPassword(password)) return { ok: false, reason: 'COMMON' };
  return { ok: true };
}

export function hashPassword(password: string): Promise<string> {
  return hash(password, ARGON2ID_OPTIONS);
}

/** True only when `password` matches `passwordHash`; a malformed hash counts as no match. */
export async function verifyPassword(passwordHash: string, password: string): Promise<boolean> {
  try {
    return await verify(passwordHash, password);
  } catch {
    return false;
  }
}

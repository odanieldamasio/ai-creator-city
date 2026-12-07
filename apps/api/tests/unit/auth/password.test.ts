import { describe, expect, it } from 'vitest';
import {
  MIN_PASSWORD_LENGTH,
  checkPasswordPolicy,
  hashPassword,
  isCommonPassword,
  verifyPassword,
} from '../../../src/modules/auth/domain/password.js';

describe('hashPassword / verifyPassword', () => {
  it('produces an Argon2id hash that never contains the password', async () => {
    const hash = await hashPassword('correct horse battery staple');
    expect(hash).toMatch(/^\$argon2id\$/);
    expect(hash).not.toContain('correct horse');
  });

  it('salts every hash', async () => {
    const password = 'correct horse battery staple';
    expect(await hashPassword(password)).not.toBe(await hashPassword(password));
  });

  it('accepts the right password and rejects wrong ones', async () => {
    const hash = await hashPassword('correct horse battery staple');
    await expect(verifyPassword(hash, 'correct horse battery staple')).resolves.toBe(true);
    await expect(verifyPassword(hash, 'Correct horse battery staple')).resolves.toBe(false);
    await expect(verifyPassword(hash, '')).resolves.toBe(false);
  });

  it('rejects instead of throwing when the stored hash is malformed', async () => {
    await expect(verifyPassword('not-a-hash', 'whatever password')).resolves.toBe(false);
  });
});

describe('checkPasswordPolicy', () => {
  it('requires at least 12 characters', () => {
    expect(MIN_PASSWORD_LENGTH).toBe(12);
    expect(checkPasswordPolicy('a'.repeat(5) + 'Xq9!z#')).toEqual({
      ok: false,
      reason: 'TOO_SHORT',
    });
    expect(checkPasswordPolicy('Lantern-Orbit')).toEqual({ ok: true });
    expect(checkPasswordPolicy('Lantern-Orb1')).toEqual({ ok: true });
    expect(checkPasswordPolicy('Lantern-Orb')).toEqual({ ok: false, reason: 'TOO_SHORT' });
  });

  it('counts characters, not UTF-16 code units', () => {
    // 11 emoji are 22 code units but only 11 characters.
    expect(checkPasswordPolicy('🔒'.repeat(11))).toEqual({ ok: false, reason: 'TOO_SHORT' });
    expect(checkPasswordPolicy('🔒'.repeat(12))).toEqual({ ok: true });
  });

  it.each(['passwordpassword', 'PASSWORDPASSWORD', 'PassWordPassWord', '123456789012'])(
    'rejects the common password %s regardless of letter case',
    (password) => {
      expect(isCommonPassword(password)).toBe(true);
      expect(checkPasswordPolicy(password)).toEqual({ ok: false, reason: 'COMMON' });
    },
  );

  it('accepts an uncommon password', () => {
    expect(isCommonPassword('Lantern-Orbit-Quartz-47')).toBe(false);
  });
});

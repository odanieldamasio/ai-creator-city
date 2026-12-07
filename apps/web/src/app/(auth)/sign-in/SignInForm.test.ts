import { PROBLEM_TYPES } from '@ai-creator-city/contracts';
import { describe, expect, it } from 'vitest';
import { messages } from '@/i18n/messages';
import { ApiError } from '@/lib/api/errors';
import { signInErrorMessage } from './SignInForm';

describe('signInErrorMessage', () => {
  it('does not say whether the email or the password was wrong', () => {
    const error = new ApiError({ type: PROBLEM_TYPES.unauthorized, title: 'x', status: 401 });
    expect(signInErrorMessage(error)).toBe(messages.signIn.invalidCredentials);
  });

  it('says until when sign-in is blocked', () => {
    const error = new ApiError(
      { type: PROBLEM_TYPES.tooManyRequests, title: 'x', status: 429 },
      840,
    );
    const now = new Date(2026, 11, 6, 14, 0, 0);
    expect(signInErrorMessage(error, now)).toBe(messages.signIn.blocked('14:14'));
  });
});

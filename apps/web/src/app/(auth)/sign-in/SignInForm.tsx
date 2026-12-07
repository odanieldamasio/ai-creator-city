'use client';

import { PROBLEM_TYPES } from '@ai-creator-city/contracts';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useRouter, useSearchParams } from 'next/navigation';
import type { FormEvent } from 'react';
import { formatTime } from '@/i18n/format';
import { messages } from '@/i18n/messages';
import { errorMessage, isApiError } from '@/lib/api/errors';
import { queryKeys, signIn } from '@/lib/api/queries';
import { safeReturnPath } from '@/lib/routes';
import styles from './sign-in.module.css';

/** Sign-in failure text: wrong credentials, blocked until a time (FR-040), or a generic error. */
export function signInErrorMessage(error: unknown, now: Date = new Date()): string {
  if (!isApiError(error)) return errorMessage(error);
  if (error.type === PROBLEM_TYPES.unauthorized) return messages.signIn.invalidCredentials;
  if (error.type === PROBLEM_TYPES.validation) return messages.signIn.invalidInput;
  if (error.type === PROBLEM_TYPES.tooManyRequests && error.retryAfterSeconds) {
    const until = new Date(now.getTime() + error.retryAfterSeconds * 1000);
    return messages.signIn.blocked(formatTime(until));
  }
  return errorMessage(error);
}

export function SignInForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const queryClient = useQueryClient();
  const mutation = useMutation({
    mutationFn: signIn,
    onSuccess: (session) => {
      queryClient.clear();
      queryClient.setQueryData(queryKeys.session, session);
      router.replace(safeReturnPath(searchParams.get('next')));
    },
  });

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const text = (name: string) => {
      const value = form.get(name);
      return typeof value === 'string' ? value : '';
    };
    mutation.mutate({ email: text('email').trim(), password: text('password') });
  }

  return (
    <form className={styles.form} onSubmit={onSubmit} noValidate>
      {mutation.isError ? (
        <p className={styles.error} role="alert">
          {signInErrorMessage(mutation.error)}
        </p>
      ) : null}
      <div className={styles.field}>
        <label htmlFor="email">{messages.signIn.email}</label>
        <input id="email" name="email" type="email" autoComplete="username" required />
      </div>
      <div className={styles.field}>
        <label htmlFor="password">{messages.signIn.password}</label>
        <input
          id="password"
          name="password"
          type="password"
          autoComplete="current-password"
          required
        />
      </div>
      <button className={styles.submit} type="submit" disabled={mutation.isPending}>
        {mutation.isPending ? messages.signIn.submitting : messages.signIn.submit}
      </button>
    </form>
  );
}

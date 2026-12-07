'use client';

import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'next/navigation';
import { messages } from '@/i18n/messages';
import { signOut } from '@/lib/api/queries';
import { ROUTES } from '@/lib/routes';
import styles from './app.module.css';

export function SignOutButton() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const mutation = useMutation({
    mutationFn: signOut,
    // Signed out on the server or the session had already ended: either way, leave.
    onSettled: () => {
      queryClient.clear();
      router.replace(ROUTES.signIn);
    },
  });
  return (
    <button
      type="button"
      className={styles.signOut}
      disabled={mutation.isPending}
      onClick={() => {
        mutation.mutate();
      }}
    >
      {mutation.isPending ? messages.shell.signingOut : messages.shell.signOut}
    </button>
  );
}

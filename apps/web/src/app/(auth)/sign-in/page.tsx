import type { Metadata } from 'next';
import { Suspense } from 'react';
import { messages } from '@/i18n/messages';
import { SignInForm } from './SignInForm';
import styles from './sign-in.module.css';

export const metadata: Metadata = {
  title: `${messages.signIn.title} · ${messages.app.name}`,
};

export default function SignInPage() {
  return (
    <main className={styles.page}>
      <h1 className={styles.title}>{messages.app.name}</h1>
      <p>{messages.signIn.description}</p>
      {/* The form reads the `next` query parameter, which needs a Suspense boundary. */}
      <Suspense>
        <SignInForm />
      </Suspense>
    </main>
  );
}

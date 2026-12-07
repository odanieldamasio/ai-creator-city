import Link from 'next/link';
import type { ReactNode } from 'react';
import { messages } from '@/i18n/messages';
import { ROUTES } from '@/lib/routes';
import { SignOutButton } from './SignOutButton';
import { UnsavedChangeNotice } from './UnsavedChangeNotice';
import styles from './app.module.css';

/** Shell of every signed-in page. */
export default function AppLayout({ children }: Readonly<{ children: ReactNode }>) {
  return (
    <>
      <header className={styles.header}>
        <p className={styles.brand}>{messages.app.name}</p>
        <nav className={styles.nav} aria-label={messages.shell.mainNavigation}>
          <Link href={ROUTES.city}>{messages.shell.city}</Link>
          <Link href={ROUTES.companies}>{messages.shell.companies}</Link>
          <SignOutButton />
        </nav>
      </header>
      <main className={styles.main}>
        <UnsavedChangeNotice />
        {children}
      </main>
    </>
  );
}

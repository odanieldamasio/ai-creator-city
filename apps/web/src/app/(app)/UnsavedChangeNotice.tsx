'use client';

import { useSyncExternalStore } from 'react';
import { messages } from '@/i18n/messages';
import {
  dismissUnsavedChangeNotice,
  hasUnsavedChangeNotice,
  subscribeUnsavedChangeNotice,
} from '@/lib/api/unsaved-change-notice';
import styles from './app.module.css';

/**
 * Tells the owner, after signing in again, that the change interrupted by the end of the session
 * was not applied (spec Edge Cases). Stays until dismissed.
 */
export function UnsavedChangeNotice() {
  const visible = useSyncExternalStore(
    subscribeUnsavedChangeNotice,
    hasUnsavedChangeNotice,
    () => false,
  );
  if (!visible) return null;
  return (
    <div className={styles.notice} role="status">
      <p>{messages.session.unsavedChange}</p>
      <button type="button" className={styles.dismiss} onClick={dismissUnsavedChangeNotice}>
        {messages.session.dismiss}
      </button>
    </div>
  );
}

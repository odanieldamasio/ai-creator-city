/**
 * Remembers that a change was lost because the session ended mid-request (spec Edge Cases), so
 * the owner is told after signing in again. Kept in `sessionStorage`: it belongs to this browser
 * tab and never leaves the browser. Readable as an external store (`useSyncExternalStore`).
 */

const STORAGE_KEY = 'acc:unsaved-change';
const listeners = new Set<() => void>();

function storage(): Storage | null {
  try {
    return typeof window === 'undefined' ? null : window.sessionStorage;
  } catch {
    // Storage can be disabled by the browser; the notice is then simply not shown.
    return null;
  }
}

function notify(): void {
  for (const listener of listeners) listener();
}

export function rememberUnsavedChange(): void {
  storage()?.setItem(STORAGE_KEY, '1');
  notify();
}

export function hasUnsavedChangeNotice(): boolean {
  return storage()?.getItem(STORAGE_KEY) === '1';
}

/** The owner read the notice. */
export function dismissUnsavedChangeNotice(): void {
  storage()?.removeItem(STORAGE_KEY);
  notify();
}

export function subscribeUnsavedChangeNotice(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

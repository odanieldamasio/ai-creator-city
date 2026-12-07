/**
 * Remembers that a change was lost because the session ended mid-request (spec Edge Cases), so
 * the sign-in page can tell the owner after the next sign-in. Kept in `sessionStorage`: it
 * belongs to this browser tab only and never leaves the browser.
 */

const STORAGE_KEY = 'acc:unsaved-change';

function storage(): Storage | null {
  try {
    return typeof window === 'undefined' ? null : window.sessionStorage;
  } catch {
    // Storage can be disabled by the browser; the notice is then simply not shown.
    return null;
  }
}

export function rememberUnsavedChange(): void {
  storage()?.setItem(STORAGE_KEY, '1');
}

/** True once after a change was lost; reading the notice clears it. */
export function takeUnsavedChangeNotice(): boolean {
  const store = storage();
  if (store?.getItem(STORAGE_KEY) !== '1') return false;
  store.removeItem(STORAGE_KEY);
  return true;
}

/**
 * Keeps the "return to the app you came from" path alive across the whole auth
 * journey.
 *
 * The product apps hand off with `?return_to=<their page>`. From here a person
 * may step through login, registration, forgot-password and reset-password, and
 * every one of those pages used to link to the next with a bare `/login` or
 * `/register` — dropping the return path, so a successful login landed on the
 * account screen instead of the app that started it. The value is remembered in
 * sessionStorage and a short TTL stops a forgotten handoff from redirecting a
 * much later sign-in.
 */

import { safeReturnTo } from './redirect-policy';

const KEY = 'nasven.auth.return_to';
const TTL_MS = 30 * 60 * 1000;

export function rememberReturnTo(raw: string | null | undefined): void {
  if (typeof window === 'undefined') return;
  const safe = safeReturnTo(raw);
  try {
    if (safe) {
      sessionStorage.setItem(KEY, JSON.stringify({ url: safe, at: Date.now() }));
    } else if (raw) {
      // An explicitly rejected target must not leave a stale earlier one behind.
      sessionStorage.removeItem(KEY);
    }
  } catch {
    /* storage blocked: the query param still covers the current page */
  }
}

/** Query param wins (and is remembered); otherwise a recent stored value. */
export function readReturnTo(param: string | null | undefined): string | null {
  const fromQuery = safeReturnTo(param);
  if (fromQuery) {
    rememberReturnTo(fromQuery);
    return fromQuery;
  }
  if (typeof window === 'undefined') return null;
  try {
    const raw = sessionStorage.getItem(KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { url?: string; at?: number };
    if (!parsed?.url || !parsed.at || Date.now() - parsed.at > TTL_MS) {
      sessionStorage.removeItem(KEY);
      return null;
    }
    return safeReturnTo(parsed.url);
  } catch {
    return null;
  }
}

export function clearReturnTo(): void {
  if (typeof window === 'undefined') return;
  try {
    sessionStorage.removeItem(KEY);
  } catch {
    /* storage blocked */
  }
}

/** Adds `return_to` to an auth-app link without clobbering an existing query. */
export function withReturnTo(path: string, returnTo: string | null | undefined): string {
  if (!returnTo) return path;
  const separator = path.includes('?') ? '&' : '?';
  return `${path}${separator}return_to=${encodeURIComponent(returnTo)}`;
}

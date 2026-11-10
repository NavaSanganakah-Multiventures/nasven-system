'use client';

import { useSyncExternalStore } from 'react';
import { getAdminAccessToken, setAdminAccessToken, adminApi } from './admin-api';

const AUTH_EVENT = 'nasven_admin_auth_event';
const USER_KEY = 'nasven_admin_user';

const emptySubscribe = () => () => {};

export function useIsMounted(): boolean {
  return useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false
  );
}

function subscribeAuth(callback: () => void) {
  if (typeof window === 'undefined') return () => {};
  window.addEventListener(AUTH_EVENT, callback);
  window.addEventListener('storage', callback);
  return () => {
    window.removeEventListener(AUTH_EVENT, callback);
    window.removeEventListener('storage', callback);
  };
}

let cachedUserRaw: string | null = null;
let cachedUserSnapshot: Record<string, any> | null = null;

function getAdminUserSnapshot(): Record<string, any> | null {
  if (typeof window === 'undefined') return null;
  try {
    // Only non-sensitive profile data is persisted; tokens never are (review H3).
    const u = localStorage.getItem(USER_KEY);
    if (u === cachedUserRaw) {
      return cachedUserSnapshot;
    }
    cachedUserRaw = u;
    if (!u) {
      cachedUserSnapshot = null;
      return null;
    }
    const parsed = JSON.parse(u);
    cachedUserSnapshot = parsed?.isSuperAdmin ? parsed : null;
    return cachedUserSnapshot;
  } catch {
    cachedUserSnapshot = null;
    return null;
  }
}

let cachedTokenRaw: string | null | undefined;
let cachedTokenSnapshot: string | null = null;

/**
 * The access token is kept in memory only (review H3). After a reload it is
 * re-minted from the HttpOnly refresh cookie by adminFetch/refreshAdminToken.
 */
function getAdminTokenSnapshot(): string | null {
  if (typeof window === 'undefined') return null;
  const current = getAdminAccessToken();
  if (current === cachedTokenRaw) return cachedTokenSnapshot;
  cachedTokenRaw = current;
  cachedTokenSnapshot = current;
  return cachedTokenSnapshot;
}

/**
 * Persists the session. The refresh token is NEVER stored here — it lives in an
 * HttpOnly cookie set by the API. The access token stays in memory.
 * `refreshToken` is accepted for call-site compatibility and ignored.
 */
export function setAdminSession(token: string | null, user: any = null, _refreshToken?: string | null) {
  if (typeof window === 'undefined') return;
  setAdminAccessToken(token);
  if (token && user?.isSuperAdmin) {
    localStorage.setItem(USER_KEY, JSON.stringify(user));
  } else {
    localStorage.removeItem(USER_KEY);
  }
  // Invalidate snapshot cache
  cachedUserRaw = null;
  cachedUserSnapshot = null;
  cachedTokenRaw = undefined;
  cachedTokenSnapshot = null;
  window.dispatchEvent(new Event(AUTH_EVENT));
}

/**
 * Server-truth superadmin verification (review L4). Called on mount so the
 * console's own opinion of the user is confirmed by GET /auth/me before any
 * admin screen is rendered.
 */
export async function verifyAdminSession(): Promise<boolean> {
  try {
    const res = await adminApi.me();
    const profile = res?.data;
    const isSuperAdmin = Boolean(profile?.isSuperAdmin);
    if (!isSuperAdmin) {
      setAdminSession(null, null);
      return false;
    }
    setAdminSession(getAdminAccessToken(), { ...profile, isSuperAdmin: true });
    return true;
  } catch {
    return false;
  }
}

export function useAdminSession() {
  const isMounted = useIsMounted();

  const adminUser = useSyncExternalStore<Record<string, any> | null>(
    subscribeAuth,
    getAdminUserSnapshot,
    () => null
  );

  const token = useSyncExternalStore(
    subscribeAuth,
    getAdminTokenSnapshot,
    () => null
  );

  return {
    isMounted,
    token,
    adminUser,
    login: (authToken: string, user: unknown, refreshToken?: string | null) =>
      setAdminSession(authToken, user, refreshToken),
    logout: () => setAdminSession(null, null),
  };
}

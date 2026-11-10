'use client';

import { useEffect, useSyncExternalStore } from 'react';

const AUTH_EVENT = 'nasven_admin_auth_event';

/**
 * Session state lives in memory only. The real session is the HttpOnly
 * nasven_access_token cookie, which JavaScript cannot read — so an XSS bug
 * cannot lift an admin token out of storage.
 */
const memory: { token: string | null; user: string | null } = { token: null, user: null };

const sessionStore = {
  getItem(key: string): string | null {
    if (key === 'nasven_admin_token') return memory.token;
    if (key === 'nasven_admin_user') return memory.user;
    return null;
  },
  setItem(key: string, value: string): void {
    if (key === 'nasven_admin_token') memory.token = value;
    else if (key === 'nasven_admin_user') memory.user = value;
  },
  removeItem(key: string): void {
    if (key === 'nasven_admin_token') memory.token = null;
    else if (key === 'nasven_admin_user') memory.user = null;
  },
};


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
    const u = sessionStore.getItem('nasven_admin_user');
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

let cachedTokenRaw: string | null = null;
let cachedTokenUserRaw: string | null = null;
let cachedTokenSnapshot: string | null = null;

function getAdminTokenSnapshot(): string | null {
  if (typeof window === 'undefined') return null;
  try {
    const adminToken = sessionStore.getItem('nasven_admin_token');
    const u = sessionStore.getItem('nasven_admin_user');
    if (adminToken === cachedTokenRaw && u === cachedTokenUserRaw) {
      return cachedTokenSnapshot;
    }
    cachedTokenRaw = adminToken;
    cachedTokenUserRaw = u;
    if (!adminToken || !u) {
      cachedTokenSnapshot = null;
      return null;
    }
    const parsed = JSON.parse(u);
    cachedTokenSnapshot = parsed?.isSuperAdmin ? adminToken : null;
    return cachedTokenSnapshot;
  } catch {
    cachedTokenSnapshot = null;
    return null;
  }
}

export function setAdminSession(token: string | null, user: any = null, refreshToken?: string | null) {
  if (typeof window === 'undefined') return;
  if (token && user?.isSuperAdmin) {
    sessionStore.setItem('nasven_admin_token', token);
    sessionStore.setItem('nasven_admin_user', JSON.stringify(user));
    // refresh token is issued as an HttpOnly cookie by the API, never stored here
  } else {
    sessionStore.removeItem('nasven_admin_token');
    sessionStore.removeItem('nasven_admin_user');
    /* refresh token now lives in an HttpOnly cookie */;
  }
  // Invalidate snapshot cache
  cachedUserRaw = null;
  cachedUserSnapshot = null;
  cachedTokenRaw = null;
  cachedTokenUserRaw = null;
  cachedTokenSnapshot = null;
  window.dispatchEvent(new Event(AUTH_EVENT));
}


/**
 * Restores an admin session after a page reload.
 *
 * The access token lives only in memory, so a refresh empties it. The session
 * itself is the HttpOnly cookie, so we ask the API for a fresh access token and
 * then for the profile. If either step fails, the console simply stays signed
 * out — never a fabricated session.
 */
export async function bootstrapAdminSession(): Promise<void> {
  if (typeof window === 'undefined') return;
  if (sessionStore.getItem('nasven_admin_token')) return;
  try {
    const refreshRes = await fetch('/api/v1/auth/refresh', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'include',
      body: JSON.stringify({}),
    });
    if (!refreshRes.ok) return;
    const refreshJson = await refreshRes.json().catch(() => null);
    const token =
      refreshJson?.data?.accessToken || refreshJson?.data?.tokens?.accessToken || null;
    if (!token) return;

    const meRes = await fetch('/api/v1/auth/me', {
      headers: { Authorization: `Bearer ${token}` },
      credentials: 'include',
    });
    if (!meRes.ok) return;
    const meJson = await meRes.json().catch(() => null);
    const profile = meJson?.data;
    if (!profile?.isSuperAdmin) return;
    setAdminSession(token, profile, null);
  } catch {
    // Stay signed out on any failure.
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

  // On first mount, try to restore the session from the HttpOnly cookie.
  useEffect(() => {
    void bootstrapAdminSession();
  }, []);

  return {
    isMounted,
    token,
    adminUser,
    login: (authToken: string, user: unknown, refreshToken?: string | null) =>
      setAdminSession(authToken, user, refreshToken),
    logout: () => setAdminSession(null, null),
  };
}

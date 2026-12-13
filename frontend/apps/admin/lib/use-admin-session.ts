'use client';

import { useSyncExternalStore } from 'react';

const AUTH_EVENT = 'nasven_admin_auth_event';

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

function isAdminJwtExpired(token: string): boolean {
  try {
    const part = token.split('.')[1];
    if (!part) return true;
    const b64 = part.replace(/-/g, '+').replace(/_/g, '/');
    const padded = b64.padEnd(b64.length + ((4 - (b64.length % 4)) % 4), '=');
    const bytes = Uint8Array.from(atob(padded), (c) => c.charCodeAt(0));
    const claims = JSON.parse(new TextDecoder().decode(bytes)) as Record<string, unknown>;
    const now = Math.floor(Date.now() / 1000);
    return typeof claims?.exp !== 'number' || claims.exp <= now;
  } catch {
    return true;
  }
}

let cachedUserRaw: string | null = null;
let cachedUserTokenRaw: string | null = null;
let cachedUserSnapshot: Record<string, any> | null = null;

function getAdminUserSnapshot(): Record<string, any> | null {
  if (typeof window === 'undefined') return null;
  try {
    const adminToken = localStorage.getItem('nasven_admin_token');
    const u = localStorage.getItem('nasven_admin_user');
    if (adminToken && isAdminJwtExpired(adminToken)) {
      cachedUserRaw = null;
      cachedUserTokenRaw = null;
      cachedUserSnapshot = null;
      return null;
    }
    if (u === cachedUserRaw && adminToken === cachedUserTokenRaw) {
      return cachedUserSnapshot;
    }
    cachedUserRaw = u;
    cachedUserTokenRaw = adminToken;
    if (!adminToken || !u) {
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
    const adminToken = localStorage.getItem('nasven_admin_token');
    const u = localStorage.getItem('nasven_admin_user');
    if (adminToken && isAdminJwtExpired(adminToken)) {
      cachedTokenRaw = null;
      cachedTokenUserRaw = null;
      cachedTokenSnapshot = null;
      return null;
    }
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

/**
 * A dead session must read as "log in again", never as a raw 401. The console
 * is a single page, so the login modal is its redirect target; this notice is
 * handed to that modal through sessionStorage.
 */
export const ADMIN_AUTH_NOTICE_KEY = 'nasven_admin_auth_notice';

export function markAdminSessionExpired(): void {
  if (typeof window === 'undefined') return;
  try {
    sessionStorage.setItem(
      ADMIN_AUTH_NOTICE_KEY,
      'आपका सत्र समाप्त हो गया है। कृपया पुनः लॉगिन करें।'
    );
  } catch {
    // Storage can be unavailable; the login modal still appears.
  }
}

export function setAdminSession(token: string | null, user: any = null, refreshToken?: string | null) {
  if (typeof window === 'undefined') return;
  const isAllowed = user?.isSuperAdmin === true;
  if (token && isAllowed) {
    localStorage.setItem('nasven_admin_token', token);
    localStorage.setItem('nasven_admin_user', JSON.stringify(user));
    // Refresh token is intentionally NOT persisted (audit phase 2): it lives
    // only in the HttpOnly host-only admin cookie set by the API
    // (Path=/api/v1/admin/auth). Drop any legacy localStorage copy.
    void refreshToken;
    localStorage.removeItem('nasven_admin_refresh_token');
  } else {
    localStorage.removeItem('nasven_admin_token');
    localStorage.removeItem('nasven_admin_user');
    localStorage.removeItem('nasven_admin_refresh_token');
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
 * Clears local admin state and, best-effort, revokes the server session.
 * The old logout only removed localStorage: the `user_sessions` row and the
 * `.nasven.com` cookies stayed alive.
 */
export function clearAdminSession(): void {
  if (typeof window === 'undefined') return;
  const token = localStorage.getItem('nasven_admin_token');
  const refreshToken = localStorage.getItem('nasven_admin_refresh_token');
  setAdminSession(null, null);
  const host = window.location.hostname;
  const apiOrigin =
    host === 'localhost'
      ? 'http://localhost:3000'
      : host === '127.0.0.1'
        ? 'http://127.0.0.1:3000'
        : 'https://api.nasven.com';
  const logoutTarget = `${apiOrigin}/api/v1/oauth/logout?post_logout_redirect_uri=${encodeURIComponent(window.location.origin + '/')}`;

  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), 1500);
  void fetch('/api/v1/admin/auth/logout', {
    method: 'POST',
    credentials: 'include',
    keepalive: true,
    signal: controller.signal,
    headers: {
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(refreshToken ? { 'Content-Type': 'application/json' } : {}),
    },
    ...(refreshToken ? { body: JSON.stringify({ refreshToken }) } : {}),
  })
    .catch(() => {})
    .finally(() => {
      window.clearTimeout(timer);
      window.location.assign(logoutTarget);
    });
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
    logout: () => clearAdminSession(),
  };
}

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

let cachedUserRaw: string | null = null;
let cachedUserSnapshot: Record<string, any> | null = null;

function isPortalHost(): boolean {
  if (typeof window === 'undefined') return false;
  return window.location.hostname.includes('portal');
}

function getAdminUserSnapshot(): Record<string, any> | null {
  if (typeof window === 'undefined') return null;
  try {
    const u = localStorage.getItem('nasven_admin_user');
    if (u === cachedUserRaw) {
      return cachedUserSnapshot;
    }
    cachedUserRaw = u;
    if (!u) {
      cachedUserSnapshot = null;
      return null;
    }
    const parsed = JSON.parse(u);
    cachedUserSnapshot = isPortalHost() || parsed?.isSuperAdmin ? parsed : null;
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
    cachedTokenSnapshot = isPortalHost() || parsed?.isSuperAdmin ? adminToken : null;
    return cachedTokenSnapshot;
  } catch {
    cachedTokenSnapshot = null;
    return null;
  }
}

export function setAdminSession(token: string | null, user: any = null, refreshToken?: string | null) {
  if (typeof window === 'undefined') return;
  const isAllowed = user?.isSuperAdmin || isPortalHost() || user?.role === 'OWNER' || user?.role === 'ADMIN';
  if (token && isAllowed) {
    localStorage.setItem('nasven_admin_token', token);
    localStorage.setItem('nasven_admin_user', JSON.stringify(user));
    if (refreshToken) localStorage.setItem('nasven_admin_refresh_token', refreshToken);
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

'use client';

import { useSyncExternalStore } from 'react';

const PORTAL_AUTH_EVENT = 'nasven_portal_auth_event';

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
  window.addEventListener(PORTAL_AUTH_EVENT, callback);
  window.addEventListener('storage', callback);
  return () => {
    window.removeEventListener(PORTAL_AUTH_EVENT, callback);
    window.removeEventListener('storage', callback);
  };
}

let cachedUserRaw: string | null = null;
let cachedUserSnapshot: Record<string, any> | null = null;

function getPortalUserSnapshot(): Record<string, any> | null {
  if (typeof window === 'undefined') return null;
  try {
    const u = localStorage.getItem('nasven_portal_user');
    if (u === cachedUserRaw) return cachedUserSnapshot;
    cachedUserRaw = u;
    if (!u) {
      cachedUserSnapshot = null;
      return null;
    }
    cachedUserSnapshot = JSON.parse(u);
    return cachedUserSnapshot;
  } catch {
    cachedUserSnapshot = null;
    return null;
  }
}

let cachedTokenRaw: string | null = null;
let cachedTokenSnapshot: string | null = null;

function getPortalTokenSnapshot(): string | null {
  if (typeof window === 'undefined') return null;
  try {
    const token = localStorage.getItem('nasven_portal_token');
    if (token === cachedTokenRaw) return cachedTokenSnapshot;
    cachedTokenRaw = token;
    cachedTokenSnapshot = token || null;
    return cachedTokenSnapshot;
  } catch {
    cachedTokenSnapshot = null;
    return null;
  }
}

export function setPortalSession(
  token: string | null,
  user: any = null,
  refreshToken?: string | null
) {
  if (typeof window === 'undefined') return;
  if (token && user) {
    localStorage.setItem('nasven_portal_token', token);
    localStorage.setItem('nasven_portal_user', JSON.stringify(user));
    if (refreshToken) localStorage.setItem('nasven_portal_refresh_token', refreshToken);
  } else {
    localStorage.removeItem('nasven_portal_token');
    localStorage.removeItem('nasven_portal_user');
    localStorage.removeItem('nasven_portal_refresh_token');
  }
  cachedUserRaw = null;
  cachedUserSnapshot = null;
  cachedTokenRaw = null;
  cachedTokenSnapshot = null;
  window.dispatchEvent(new Event(PORTAL_AUTH_EVENT));
}

export function usePortalSession() {
  const isMounted = useIsMounted();
  const user = useSyncExternalStore(subscribeAuth, getPortalUserSnapshot, () => null);
  const token = useSyncExternalStore(subscribeAuth, getPortalTokenSnapshot, () => null);

  return {
    isMounted,
    token,
    user,
    orgId: user?.orgId || '',
    orgName: user?.organizationName || user?.orgName || 'Client Organization',
    login: (authToken: string, userData: any, refresh?: string | null) =>
      setPortalSession(authToken, userData, refresh),
    logout: () => setPortalSession(null, null),
  };
}


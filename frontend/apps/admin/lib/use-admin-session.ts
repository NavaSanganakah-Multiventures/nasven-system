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

function getCookie(name: string): string | null {
  if (typeof window === 'undefined') return null;
  const match = document.cookie.match(new RegExp('(^|;\\s*)' + name + '=([^;]*)'));
  return match ? decodeURIComponent(match[2]) : null;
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

export function setAdminSession(token: string | null, user: unknown = null) {
  if (typeof window === 'undefined') return;
  if (token) {
    localStorage.setItem('nasven_admin_token', token);
    localStorage.setItem('nasven_access_token', token);
    if (user) {
      localStorage.setItem('nasven_admin_user', JSON.stringify(user));
    }
  } else {
    localStorage.removeItem('nasven_admin_token');
    localStorage.removeItem('nasven_admin_user');
  }
  window.dispatchEvent(new Event(AUTH_EVENT));
}

export function useAdminSession() {
  const isMounted = useIsMounted();

  const token = useSyncExternalStore(
    subscribeAuth,
    () => {
      try {
        return (
          localStorage.getItem('nasven_admin_token') ||
          localStorage.getItem('nasven_access_token') ||
          getCookie('nasven_access_token')
        );
      } catch {
        return null;
      }
    },
    () => null
  );

  const adminUser = useSyncExternalStore<Record<string, any> | null>(
    subscribeAuth,
    () => {
      try {
        const u = localStorage.getItem('nasven_admin_user') || localStorage.getItem('nasven_user');
        return u ? JSON.parse(u) : null;
      } catch {
        return null;
      }
    },
    () => null
  );

  return {
    isMounted,
    token,
    adminUser,
    login: (authToken: string, user: unknown) => setAdminSession(authToken, user),
    logout: () => setAdminSession(null, null),
  };
}

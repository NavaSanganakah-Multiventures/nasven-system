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

export function setAdminSession(token: string | null, user: any = null) {
  if (typeof window === 'undefined') return;
  if (token && user?.isSuperAdmin) {
    localStorage.setItem('nasven_admin_token', token);
    localStorage.setItem('nasven_admin_user', JSON.stringify(user));
  } else {
    localStorage.removeItem('nasven_admin_token');
    localStorage.removeItem('nasven_admin_user');
  }
  window.dispatchEvent(new Event(AUTH_EVENT));
}

export function useAdminSession() {
  const isMounted = useIsMounted();

  const adminUser = useSyncExternalStore<Record<string, any> | null>(
    subscribeAuth,
    () => {
      try {
        const u = localStorage.getItem('nasven_admin_user');
        if (!u) return null;
        const parsed = JSON.parse(u);
        return parsed?.isSuperAdmin ? parsed : null;
      } catch {
        return null;
      }
    },
    () => null
  );

  const token = useSyncExternalStore(
    subscribeAuth,
    () => {
      try {
        const adminToken = localStorage.getItem('nasven_admin_token');
        const u = localStorage.getItem('nasven_admin_user');
        if (!adminToken || !u) return null;
        const parsed = JSON.parse(u);
        return parsed?.isSuperAdmin ? adminToken : null;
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

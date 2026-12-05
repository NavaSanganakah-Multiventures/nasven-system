'use client';

// Astrology NASA — Auth context (user state + auto SSO hydration + logout)

import { createContext, useContext, useEffect, useState, ReactNode, useCallback } from 'react';
import {
  AUTH_EVENT,
  getAccessToken,
  getRefreshToken,
  getStoredUser,
  setStoredUser,
  setApiKey,
  clearAuthState,
  refreshAuthSession,
} from '@/lib/api-client';
import { logout as doLogout, fetchMe } from '@/lib/auth';
import type { AuthUser } from '@/lib/types';

interface AuthContextValue {
  user: AuthUser | null;
  isLoggedIn: boolean;
  logout: () => void;
  refreshUser: () => void;
}

const AuthContext = createContext<AuthContextValue>({
  user: null,
  isLoggedIn: false,
  logout: () => undefined,
  refreshUser: () => undefined,
});

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [isLoggedIn, setIsLoggedIn] = useState(false);

  const refreshUser = useCallback(async () => {
    let token = getAccessToken();
    const stored = getStoredUser<AuthUser>();

    // A 2-hour access cookie can be gone while the DB session is still valid:
    // renew from the refresh token before deciding the person is signed out.
    if (!token && getRefreshToken()) {
      token = await refreshAuthSession();
    }

    if (!token) {
      setUser(null);
      setIsLoggedIn(false);
      return;
    }

    // Always verify. The old short-circuit trusted whatever was in
    // localStorage, so an expired access token looked like a live login until
    // the next API call failed.
    const res = await fetchMe();
    if (res.success && res.data?.user) {
      const fetchedUser = res.data.user;
      setStoredUser<AuthUser>(fetchedUser);
      if (fetchedUser.api_key) {
        setApiKey(fetchedUser.api_key);
      }
      setUser(fetchedUser);
      setIsLoggedIn(true);
      return;
    }

    // A temporary network failure is not a logout.
    if (res.error?.code === 'NETWORK_ERROR' && stored) {
      setUser(stored);
      setIsLoggedIn(true);
      return;
    }

    // Refresh was tried inside fetchMe and failed: the session is really gone.
    clearAuthState();
    setUser(null);
    setIsLoggedIn(false);
  }, []);

  useEffect(() => {
    refreshUser();

    // `storage` fires in other tabs; AUTH_EVENT covers this tab. Without these
    // listeners a failed refresh cleared storage but left the navbar signed in.
    const onChange = () => {
      refreshUser();
    };
    window.addEventListener(AUTH_EVENT, onChange);
    window.addEventListener('storage', onChange);
    return () => {
      window.removeEventListener(AUTH_EVENT, onChange);
      window.removeEventListener('storage', onChange);
    };
  }, [refreshUser]);

  const logout = useCallback(() => {
    setUser(null);
    setIsLoggedIn(false);
    void doLogout();
  }, []);

  return (
    <AuthContext.Provider value={{ user, isLoggedIn, logout, refreshUser }}>
      {children}
    </AuthContext.Provider>
  );
}

export const useAuth = () => useContext(AuthContext);

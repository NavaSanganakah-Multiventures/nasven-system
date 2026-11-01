'use client';

// Astrology NASA — Auth context (user state + auto SSO hydration + logout)

import { createContext, useContext, useEffect, useState, ReactNode, useCallback } from 'react';
import { getAccessToken, getStoredUser, setStoredUser, setApiKey, clearAuthState } from '@/lib/api-client';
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
    const stored = getStoredUser<AuthUser>();
    const token = getAccessToken();

    if (stored && token) {
      setUser(stored);
      setIsLoggedIn(true);
      return;
    }

    // SSO auto-hydration: token exists (e.g. from LMS via cookie), but stored user not populated
    if (token) {
      try {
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
        } else {
          clearAuthState();
        }
      } catch {
        clearAuthState();
      }
    }

    setUser(null);
    setIsLoggedIn(false);
  }, []);

  useEffect(() => {
    refreshUser();
  }, [refreshUser]);

  const logout = useCallback(() => {
    doLogout();
    setUser(null);
    setIsLoggedIn(false);
  }, []);

  return (
    <AuthContext.Provider value={{ user, isLoggedIn, logout, refreshUser }}>
      {children}
    </AuthContext.Provider>
  );
}

export const useAuth = () => useContext(AuthContext);

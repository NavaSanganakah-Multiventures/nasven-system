'use client';

// Astrology NASA — Auth context (user state + logout)

import { createContext, useContext, useEffect, useState, ReactNode, useCallback } from 'react';
import { getAccessToken, getStoredUser } from '@/lib/api-client';
import { logout as doLogout } from '@/lib/auth';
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

  const refreshUser = useCallback(() => {
    const stored = getStoredUser<AuthUser>();
    const token = getAccessToken();
    setUser(stored);
    setIsLoggedIn(Boolean(stored && token));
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
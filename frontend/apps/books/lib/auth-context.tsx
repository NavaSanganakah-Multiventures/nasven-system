'use client';

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import { ApiError, booksApi, clearSession, hasStoredSession } from './api';
import type { AuthProfile } from './types';

type AuthStatus = 'loading' | 'authenticated' | 'unauthenticated';

export interface LoginOutcome {
  requiresTwoFactor: boolean;
  twoFactorToken?: string;
  method?: string;
  devOtp?: string;
}

interface AuthContextValue {
  user: AuthProfile | null;
  status: AuthStatus;
  login: (email: string, password: string) => Promise<LoginOutcome>;
  verifyTwoFactor: (twoFactorToken: string, code: string) => Promise<void>;
  logout: () => Promise<void>;
  invalidateSession: () => void;
  refreshProfile: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

function profileFromLogin(user: {
  id: string;
  email: string;
  orgId: string;
  role: string;
}): AuthProfile {
  return {
    userId: user.id,
    email: user.email,
    orgId: user.orgId,
    role: user.role,
  };
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<AuthProfile | null>(null);
  const [status, setStatus] = useState<AuthStatus>('loading');

  useEffect(() => {
    let active = true;

    async function restoreSession() {
      if (!hasStoredSession()) {
        if (active) setStatus('unauthenticated');
        return;
      }
      try {
        const profile = await booksApi.me();
        if (!active) return;
        setUser(profile);
        setStatus('authenticated');
      } catch {
        clearSession();
        if (!active) return;
        setUser(null);
        setStatus('unauthenticated');
      }
    }

    void restoreSession();
    return () => {
      active = false;
    };
  }, []);

  const login = useCallback(async (email: string, password: string): Promise<LoginOutcome> => {
    const data = await booksApi.login(email, password);
    if (data.requiresTwoFactor) {
      return {
        requiresTwoFactor: true,
        twoFactorToken: data.twoFactorToken,
        method: data.method,
        devOtp: data.devOtp,
      };
    }
    if (!data.tokens) {
      throw new ApiError(
        'The authentication response did not include a session. Please try again.',
        'INVALID_SESSION'
      );
    }

    let profile: AuthProfile;
    try {
      profile = await booksApi.me();
    } catch {
      if (!data.user) throw new ApiError('Signed in, but the profile could not be loaded.', 'PROFILE_FAILED');
      profile = profileFromLogin(data.user);
    }

    setUser(profile);
    setStatus('authenticated');
    return { requiresTwoFactor: false };
  }, []);

  const verifyTwoFactor = useCallback(async (twoFactorToken: string, code: string) => {
    const data = await booksApi.verifyTwoFactor(twoFactorToken, code);
    if (!data.tokens) {
      throw new ApiError('Two-factor verification did not return a session.', 'INVALID_SESSION');
    }
    let profile: AuthProfile;
    try {
      profile = await booksApi.me();
    } catch {
      if (!data.user) throw new ApiError('Verified, but the profile could not be loaded.', 'PROFILE_FAILED');
      profile = profileFromLogin(data.user);
    }
    setUser(profile);
    setStatus('authenticated');
  }, []);

  const logout = useCallback(async () => {
    await booksApi.logout();
    setUser(null);
    setStatus('unauthenticated');
  }, []);

  const invalidateSession = useCallback(() => {
    clearSession();
    setUser(null);
    setStatus('unauthenticated');
  }, []);

  const refreshProfile = useCallback(async () => {
    if (!hasStoredSession()) return;
    const profile = await booksApi.me();
    setUser(profile);
    setStatus('authenticated');
  }, []);

  const value = useMemo(
    () => ({ user, status, login, verifyTwoFactor, logout, invalidateSession, refreshProfile }),
    [user, status, login, verifyTwoFactor, logout, invalidateSession, refreshProfile]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used within AuthProvider');
  return context;
}

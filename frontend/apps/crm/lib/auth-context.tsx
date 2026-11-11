'use client';

import React, { createContext, useContext, useEffect, useState, useCallback } from 'react';
import { Role, User } from './types';
import { apiClient } from './api-client';

interface AuthContextType {
  user: User | null;
  role: Role;
  orgId: string | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  login: (email: string, password: string) => Promise<{ success: boolean; error?: string }>;
  logout: () => void;
  networkMode: 'live' | 'standalone-demo';
  setNetworkMode: (mode: 'live' | 'standalone-demo') => void;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [networkMode, setNetworkMode] = useState<'live' | 'standalone-demo'>('live');

  const checkAuth = useCallback(async () => {
    try {
      const storedToken = apiClient.getAccessToken();
      if (storedToken) {
        const profile = await apiClient.getMe();
        setUser(profile);
      } else {
        setUser(null);
      }
    } catch {
      apiClient.clearTokens();
      setUser(null);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    checkAuth();
  }, [checkAuth]);

  const login = async (email: string, password: string): Promise<{ success: boolean; error?: string }> => {
    setIsLoading(true);
    try {
      const res = await apiClient.login(email, password);
      if (res?.user) {
        setUser(res.user);
        return { success: true };
      }
      return { success: false, error: 'Login failed: No user profile returned' };
    } catch (err: any) {
      return { success: false, error: err.message || 'Invalid credentials' };
    } finally {
      setIsLoading(false);
    }
  };

  const logout = () => {
    apiClient.clearTokens();
    setUser(null);
  };

  const role: Role = user?.role || 'STAFF';
  const orgId = user?.orgId || null;
  const isAuthenticated = !!user;

  return (
    <AuthContext.Provider
      value={{
        user,
        role,
        orgId,
        isAuthenticated,
        isLoading,
        login,
        logout,
        networkMode,
        setNetworkMode,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}

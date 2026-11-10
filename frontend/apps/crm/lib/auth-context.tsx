'use client';

import React, { createContext, useContext, useEffect, useState } from 'react';
import { Role, User } from './types';
import { apiClient } from './api-client';

interface AuthContextType {
  user: User | null;
  role: Role;
  orgId: string | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  login: (email: string, password: string) => Promise<boolean>;
  logout: () => void;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);

  useEffect(() => {
    async function initAuth() {
      try {
        const storedToken = apiClient.getAccessToken();
        if (storedToken) {
          const profile = await apiClient.getMe();
          setUser(profile);
        }
      } catch {
        // A rejected or expired session means signed out — never a demo identity.
        apiClient.clearTokens();
        setUser(null);
      } finally {
        setIsLoading(false);
      }
    }

    initAuth();
  }, []);

  const login = async (email: string, password: string): Promise<boolean> => {
    setIsLoading(true);
    try {
      const res = await apiClient.login(email, password);
      if (res.user) {
        setUser(res.user);
        return true;
      }
      return false;
    } catch {
      setUser(null);
      return false;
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

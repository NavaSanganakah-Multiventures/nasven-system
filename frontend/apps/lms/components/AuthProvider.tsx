'use client';

import React, { createContext, useContext, useEffect, useState } from 'react';
import { authAPI, getAccessToken, clearTokens, getStoredUser } from '@/lib/api';
import { useRouter } from 'next/navigation';

export interface User {
  id?: string;
  userId?: string;
  email: string;
  fullName?: string;
  name?: string;
  role?: string;
  workspace_id?: string;
  orgId?: string;
  timezone?: string;
}

interface AuthContextType {
  user: User | null;
  loading: boolean;
  login: (data: any) => Promise<any>;
  signup: (data: any) => Promise<any>;
  logout: () => Promise<void>;
  isAuthenticated: boolean;
}

const AuthContext = createContext<AuthContextType>({
  user: null,
  loading: true,
  login: async () => {},
  signup: async () => {},
  logout: async () => {},
  isAuthenticated: false,
});

export const AuthProvider = ({ children }: { children: React.ReactNode }) => {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const router = useRouter();

  useEffect(() => {
    const initAuth = async () => {
      const cached = getStoredUser();
      if (cached) {
        setUser(cached);
      }

      const token = getAccessToken();
      if (!token && !cached) {
        setLoading(false);
        return;
      }

      try {
        const res = await authAPI.me();
        if (res.success && res.data) {
          setUser(res.data);
        } else if (!cached) {
          clearTokens();
          setUser(null);
        }
      } catch (error) {
        console.warn('Auth validation encountered an issue:', error);
        if (!cached) {
          clearTokens();
          setUser(null);
        }
      } finally {
        setLoading(false);
      }
    };

    initAuth();
  }, []);

  const login = async (data: any) => {
    try {
      const res = await authAPI.login(data);
      if (res && res.success && res.user) {
        setUser(res.user);
        router.push('/dashboard');
        return res;
      }
      return res || { success: false, message: 'Invalid credentials' };
    } catch (err: any) {
      console.error('Login error:', err);
      return { success: false, message: err?.message || 'Login failed' };
    }
  };

  const signup = async (data: any) => {
    try {
      const res = await authAPI.signup(data);
      if (res && res.success && res.user) {
        setUser(res.user);
        router.push('/dashboard');
        return res;
      }
      return res || { success: false, message: 'Signup failed' };
    } catch (err: any) {
      console.error('Signup error:', err);
      return { success: false, message: err?.message || 'Registration failed' };
    }
  };

  const logout = async () => {
    try {
      await authAPI.logout();
    } catch (e) {
      console.error('Logout error:', e);
    }
    clearTokens();
    setUser(null);
    router.push('/login');
  };

  return (
    <AuthContext.Provider value={{ user, loading, login, signup, logout, isAuthenticated: !!user }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => useContext(AuthContext);

'use client';

import React, { createContext, useContext, useState, useEffect } from 'react';
import {
  marketplaceApi,
  TOKEN_KEY,
  USER_KEY,
  ORG_KEY,
  MEMBERSHIPS_KEY,
  getStoredToken,
  setCookie,
  clearCookie,
} from './marketplace-api';

export interface UserProfile {
  id: string;
  email: string;
  fullName: string;
  orgId: string;
  role: string;
  isSuperAdmin?: boolean;
}

export interface OrgMembership {
  orgId: string;
  orgName: string;
  role: string;
}

interface AuthContextType {
  user: UserProfile | null;
  memberships: OrgMembership[];
  activeOrgId: string | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  canManageExtensions: boolean;
  login: (email: string, pass: string) => Promise<{ success: boolean; error?: string }>;
  logout: () => void;
  switchOrg: (orgId: string) => void;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<UserProfile | null>(null);
  const [memberships, setMemberships] = useState<OrgMembership[]>([]);
  const [activeOrgId, setActiveOrgId] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    const token = getStoredToken();
    const storedUser = typeof window !== 'undefined' ? localStorage.getItem(USER_KEY) : null;
    const storedOrg = typeof window !== 'undefined' ? localStorage.getItem(ORG_KEY) : null;
    const storedMemberships = typeof window !== 'undefined' ? localStorage.getItem(MEMBERSHIPS_KEY) : null;

    if (token) {
      if (storedUser) {
        try {
          setUser(JSON.parse(storedUser));
        } catch {
          // ignore
        }
      }
      if (storedMemberships) {
        try {
          setMemberships(JSON.parse(storedMemberships));
        } catch {
          // ignore
        }
      }
      if (storedOrg) {
        setActiveOrgId(storedOrg);
      }
    }
    setIsLoading(false);
  }, []);

  const login = async (email: string, pass: string): Promise<{ success: boolean; error?: string }> => {
    try {
      const { ok, json } = await marketplaceApi.login(email, pass);
      if (!ok || !json.data) {
        const errMsg = typeof json.error === 'string' ? json.error : json.error?.message;
        return { success: false, error: errMsg || 'Authentication failed' };
      }

      const { user: userData, tokens, activeOrgId: orgId, memberships: mems } = json.data;
      const token = tokens.accessToken;

      localStorage.setItem(TOKEN_KEY, token);
      setCookie(TOKEN_KEY, token);

      localStorage.setItem(USER_KEY, JSON.stringify(userData));
      localStorage.setItem(ORG_KEY, orgId || userData.orgId || '');
      localStorage.setItem(MEMBERSHIPS_KEY, JSON.stringify(mems || []));

      setUser(userData);
      setActiveOrgId(orgId || userData.orgId || null);
      setMemberships(mems || []);

      return { success: true };
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Network error occurred during login';
      return { success: false, error: msg };
    }
  };

  const logout = () => {
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(USER_KEY);
    localStorage.removeItem(ORG_KEY);
    localStorage.removeItem(MEMBERSHIPS_KEY);
    clearCookie(TOKEN_KEY);
    setUser(null);
    setActiveOrgId(null);
    setMemberships([]);
  };

  const switchOrg = (orgId: string) => {
    setActiveOrgId(orgId);
    localStorage.setItem(ORG_KEY, orgId);
    if (user) {
      const currentMem = memberships.find((m) => m.orgId === orgId);
      const updatedUser = { ...user, orgId, role: currentMem?.role || user.role };
      setUser(updatedUser);
      localStorage.setItem(USER_KEY, JSON.stringify(updatedUser));
    }
  };

  const canManageExtensions = Boolean(
    user && (user.role === 'OWNER' || user.role === 'ADMIN' || user.isSuperAdmin)
  );

  return (
    <AuthContext.Provider
      value={{
        user,
        memberships,
        activeOrgId,
        isAuthenticated: Boolean(user),
        isLoading,
        canManageExtensions,
        login,
        logout,
        switchOrg,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used within an AuthProvider');
  return context;
};

'use client';

import React, { createContext, useContext, useState, useEffect } from 'react';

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

const TOKEN_KEY = 'nasven_access_token';
const USER_KEY = 'nasven_user';
const ORG_KEY = 'nasven_active_org_id';
const MEMBERSHIPS_KEY = 'nasven_memberships';

function getCookieDomain(): string {
  if (typeof window === 'undefined') return '';
  const hostname = window.location.hostname;
  if (hostname.endsWith('.nasven.com') || hostname === 'nasven.com') return '.nasven.com';
  return '';
}

function getCookie(name: string): string | null {
  if (typeof window === 'undefined') return null;
  const match = document.cookie.match(new RegExp('(^|;\\s*)' + name + '=([^;]*)'));
  return match ? decodeURIComponent(match[2]) : null;
}

function setCookie(name: string, value: string, days = 30): void {
  if (typeof window === 'undefined') return;
  const domain = getCookieDomain();
  const domainStr = domain ? `; domain=${domain}` : '';
  const expires = new Date(Date.now() + days * 864e5).toUTCString();
  const secureStr = window.location.protocol === 'https:' ? '; Secure' : '';
  document.cookie = `${name}=${encodeURIComponent(value)}; path=/; expires=${expires}; SameSite=Lax${domainStr}${secureStr}`;
}

function clearCookie(name: string): void {
  if (typeof window === 'undefined') return;
  const domain = getCookieDomain();
  const domainStr = domain ? `; domain=${domain}` : '';
  document.cookie = `${name}=; path=/; expires=Thu, 01 Jan 1970 00:00:00 GMT; SameSite=Lax${domainStr}`;
}

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<UserProfile | null>(null);
  const [memberships, setMemberships] = useState<OrgMembership[]>([]);
  const [activeOrgId, setActiveOrgId] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    // Check initial auth state from localStorage or SSO cookie
    const token = typeof window !== 'undefined' ? localStorage.getItem(TOKEN_KEY) || getCookie(TOKEN_KEY) : null;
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
      const res = await fetch('https://api.nasven.com/api/v1/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password: pass }),
      });

      const json = await res.json();
      if (!res.ok || !json.success) {
        return { success: false, error: json.error?.message || json.error || 'Authentication failed' };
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
    } catch (err: any) {
      return { success: false, error: err.message || 'Network error occurred during login' };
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

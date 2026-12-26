'use client';

// NASVEN Consult — auth context (session state, auto hydration, logout).

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from 'react';
import {
  AUTH_EVENT,
  getStoredUser,
  setStoredUser,
} from '@/lib/api-client';
import { fetchMe, logout as doLogout, type AuthUser } from '@/lib/auth';
import { buildOidcLogoutUrl } from '@/lib/oidc';

interface AuthContextValue {
  user: AuthUser | null;
  isLoggedIn: boolean;
  /** False until the first session check settles. */
  isAuthReady: boolean;
  /** True while a session check is in flight. */
  isAuthChecking: boolean;
  logout: () => void;
  refreshUser: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue>({
  user: null,
  isLoggedIn: false,
  isAuthReady: false,
  isAuthChecking: true,
  logout: () => undefined,
  refreshUser: async () => undefined,
});

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [isLoggedIn, setIsLoggedIn] = useState(false);
  const [isAuthReady, setIsAuthReady] = useState(false);
  const [isAuthChecking, setIsAuthChecking] = useState(true);

  const refreshUser = useCallback(async () => {
    setIsAuthChecking(true);
    try {
      const res = await fetchMe();
      if (res.success && res.data) {
        const fetched: AuthUser = {
          userId: res.data.userId,
          email: res.data.email,
          orgId: res.data.orgId,
          role: res.data.role,
        };
        setStoredUser(fetched);
        setUser(fetched);
        setIsLoggedIn(true);
        return;
      }
      // Transient gateway failure — keep the stored identity rather than
      // bouncing a signed-in person to the login gate. A definitive auth
      // rejection clears the stored identity inside refreshAuthSession(), so
      // reaching this branch with a stored user means the failure was not
      // a session rejection.
      const stored = getStoredUser<AuthUser>();
      if (stored) {
        setUser(stored);
        setIsLoggedIn(true);
        return;
      }
      setUser(null);
      setIsLoggedIn(false);
    } finally {
      setIsAuthChecking(false);
      setIsAuthReady(true);
    }
  }, []);

  useEffect(() => {
    // Skip the bootstrap check on the OIDC callback page: it would race the
    // code exchange for the same device session (cookie-jar last-writer-wins).
    // The callback page itself calls refreshUser() after the exchange.
    const isOidcCallback =
      typeof window !== 'undefined' && window.location.pathname.startsWith('/auth/callback');
    const timer = isOidcCallback ? null : window.setTimeout(() => void refreshUser(), 0);
    const onChange = () => void refreshUser();
    window.addEventListener(AUTH_EVENT, onChange);
    window.addEventListener('storage', onChange);
    return () => {
      if (timer !== null) window.clearTimeout(timer);
      window.removeEventListener(AUTH_EVENT, onChange);
      window.removeEventListener('storage', onChange);
    };
  }, [refreshUser]);

  const logout = useCallback(() => {
    setUser(null);
    setIsLoggedIn(false);
    void doLogout().finally(() => {
      window.location.replace(buildOidcLogoutUrl('/'));
    });
  }, []);

  return (
    <AuthContext.Provider value={{ user, isLoggedIn, isAuthReady, isAuthChecking, logout, refreshUser }}>
      {children}
    </AuthContext.Provider>
  );
}

export const useAuth = () => useContext(AuthContext);

'use client';

// VartaLekh — Auth context (user state + SSO hydration + logout).
// Adapted from frontend/apps/astrology/components/AuthProvider.tsx without
// the astrology-only API-key/plan fields.

import {
  createContext,
  useContext,
  useEffect,
  useRef,
  useState,
  ReactNode,
  useCallback,
} from 'react';
import {
  AUTH_EVENT,
  getAccessToken,
  getStoredUser,
  setStoredUser,
  refreshAuthSession,
  wasRefreshRejected,
} from '@/lib/api-client';
import { buildOidcLogoutUrl } from '@/lib/oidc';
import { logout as doLogout, fetchMe } from '@/lib/auth';
import type { AuthUser } from '@/lib/types';

interface AuthContextValue {
  user: AuthUser | null;
  isLoggedIn: boolean;
  /**
   * False until the first session check finishes. Protected screens must wait
   * for this instead of treating the initial `isLoggedIn: false` as a logout.
   */
  isAuthReady: boolean;
  isAuthChecking: boolean;
  /** True once logout has started so protected routes never redirect mid-logout. */
  isLoggingOut: boolean;
  logout: () => void;
  refreshUser: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue>({
  user: null,
  isLoggedIn: false,
  isAuthReady: false,
  isAuthChecking: true,
  isLoggingOut: false,
  logout: () => undefined,
  refreshUser: async () => undefined,
});

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [isLoggedIn, setIsLoggedIn] = useState(false);
  const [isAuthReady, setIsAuthReady] = useState(false);
  const [isAuthChecking, setIsAuthChecking] = useState(false);
  const [isLoggingOut, setIsLoggingOut] = useState(false);
  const loggingOutRef = useRef(false);
  const checksInFlight = useRef(0);

  const refreshUser = useCallback(async () => {
    if (loggingOutRef.current) return;
    checksInFlight.current += 1;
    setIsAuthChecking(true);
    try {
      let token = getAccessToken();
      const stored = getStoredUser<AuthUser>();

      // An expired access token with a valid DB session: renew from the
      // HttpOnly refresh cookie before deciding the person is signed out.
      if (!token) {
        token = await refreshAuthSession();
      }

      if (loggingOutRef.current) return;

      if (!token) {
        // Transient refresh failure (5xx/timeout) must not sign the person
        // out when a stored profile remains: definitive rejection clears
        // storage inside refreshAuthSession, so a fresh read distinguishes
        // the two. Mirrors the fetchMe-failure fallback below.
        const stillStored = getStoredUser<AuthUser>();
        if (!wasRefreshRejected() && stillStored) {
          setUser(stillStored);
          setIsLoggedIn(true);
          return;
        }
        setUser(null);
        setIsLoggedIn(false);
        return;
      }

      const res = await fetchMe();
      if (loggingOutRef.current) return;
      if (res.success && res.data?.user) {
        const fetchedUser = res.data.user;
        setStoredUser<AuthUser>(fetchedUser);
        setUser(fetchedUser);
        setIsLoggedIn(true);
        return;
      }

      // Only a credential that is actually gone means "logged out". What
      // remains after a failed check is the access token or the stored
      // profile; a definitive rejection clears both (see clearAuthState),
      // so reaching this branch with either present means the gateway was
      // unreachable or timed out, which must not bounce a signed-in person
      // to /login.
      const stillHasCredential = Boolean(getAccessToken() || getStoredUser<AuthUser>());
      if (stillHasCredential) {
        console.warn(
          '[vartalekh] session check failed but credential is intact:',
          res.error?.code || 'UNKNOWN_ERROR'
        );
        const fallbackUser: AuthUser = stored || {
          id: '',
          name: 'NASVEN user',
          email: '',
          role: 'Editor',
        };
        setUser(fallbackUser);
        setIsLoggedIn(true);
        return;
      }

      setUser(null);
      setIsLoggedIn(false);
    } finally {
      checksInFlight.current = Math.max(0, checksInFlight.current - 1);
      if (checksInFlight.current === 0) setIsAuthChecking(false);
      setIsAuthReady(true);
    }
  }, []);

  useEffect(() => {
    // Skip the bootstrap refresh on the OIDC callback page: it races the code
    // exchange there (both rotate/replace the same device session, and the
    // browser cookie jar is last-writer-wins). The callback page itself calls
    // refreshUser() after the exchange completes.
    const isOidcCallback =
      typeof window !== 'undefined' && window.location.pathname.startsWith('/auth/callback');
    const id = isOidcCallback
      ? undefined
      : window.setTimeout(() => {
          void refreshUser();
        }, 0);

    const onAuthChange = () => {
      if (!loggingOutRef.current) {
        void refreshUser();
      }
    };
    const onStorage = (e: StorageEvent) => {
      if (!e.key || e.key.includes('token') || e.key.includes('nasven_')) {
        if (e.key === 'nasven-theme') return;
        onAuthChange();
      }
    };
    window.addEventListener(AUTH_EVENT, onAuthChange);
    window.addEventListener('storage', onStorage);
    return () => {
      window.clearTimeout(id);
      window.removeEventListener(AUTH_EVENT, onAuthChange);
      window.removeEventListener('storage', onStorage);
    };
  }, [refreshUser]);

  const logout = useCallback(() => {
    if (loggingOutRef.current) return;
    loggingOutRef.current = true;
    setIsLoggingOut(true);
    setUser(null);
    setIsLoggedIn(false);
    void doLogout({ silent: true }).finally(() => {
      if (typeof window !== 'undefined') {
        window.location.replace(buildOidcLogoutUrl('/'));
      }
    });
  }, []);

  return (
    <AuthContext.Provider
      value={{ user, isLoggedIn, isAuthReady, isAuthChecking, isLoggingOut, logout, refreshUser }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export const useAuth = () => useContext(AuthContext);

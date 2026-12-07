'use client';

// Astrology NASA — Auth context (user state + auto SSO hydration + logout)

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
  buildLoginUrl,
  getAccessToken,
  getRefreshToken,
  getStoredUser,
  setStoredUser,
  setApiKey,
  refreshAuthSession,
} from '@/lib/api-client';
import { logout as doLogout, fetchMe } from '@/lib/auth';
import type { AuthUser } from '@/lib/types';

interface AuthContextValue {
  user: AuthUser | null;
  isLoggedIn: boolean;
  /**
   * False until the first session check finishes. Protected screens must wait
   * for this instead of treating the initial `isLoggedIn: false` as a logout,
   * which used to bounce a freshly authenticated person straight back to the
   * login page.
   */
  isAuthReady: boolean;
  /**
   * True while a session check is in flight. `isAuthReady` only records that
   * the *first* check finished, so it stays true during later checks. A screen
   * that gates on `isLoggedIn` must also wait for this: right after
   * registration a check is running while `isLoggedIn` is still false, and
   * treating that as a logout bounced fresh accounts straight back to /login.
   */
  isAuthChecking: boolean;
  logout: () => void;
  refreshUser: () => Promise<void>;
}

/** Error codes that mean "this session is gone" are handled inside the API
 *  client: it clears storage only when the refresh endpoint definitively
 *  rejects the token. Everything else is transient and must not log out. */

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
  const [isAuthChecking, setIsAuthChecking] = useState(false);
  // Several checks can overlap (mount + AUTH_EVENT + a login finishing); the
  // flag must only clear when the last one settles.
  const checksInFlight = useRef(0);

  const refreshUser = useCallback(async () => {
    checksInFlight.current += 1;
    setIsAuthChecking(true);
    try {
      let token = getAccessToken();
      const stored = getStoredUser<AuthUser>();

      // A 2-hour access cookie can be gone while the DB session is still valid:
      // renew from the refresh token before deciding the person is signed out.
      if (!token && getRefreshToken()) {
        token = await refreshAuthSession();
      }

      if (!token) {
        setUser(null);
        setIsLoggedIn(false);
        return;
      }

      // Always verify. The old short-circuit trusted whatever was in
      // localStorage, so an expired access token looked like a live login until
      // the next API call failed.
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
      }

      // Only a credential that is actually gone means "logged out". When the
      // refresh endpoint definitively rejects a token it clears storage, so a
      // stored credential here means this failure came from the gateway, a
      // timeout or one specific endpoint — not from a dead session. Treating
      // that as a logout is what produced the login -> dashboard -> login loop.
      const stillHasCredential = Boolean(getAccessToken() || getRefreshToken());
      if (stillHasCredential) {
        console.warn(
          '[astrology] session check failed but credential is intact:',
          res.error?.code || 'UNKNOWN_ERROR'
        );
        const fallbackUser: AuthUser = stored || {
          id: '',
          name: 'NASVEN user',
          email: '',
          plan: 'free',
          api_key: null,
        };
        setUser(fallbackUser);
        setIsLoggedIn(true);
        return;
      }

      // The refresh endpoint rejected the token and cleared it: really signed out.
      setUser(null);
      setIsLoggedIn(false);
    } finally {
      checksInFlight.current = Math.max(0, checksInFlight.current - 1);
      if (checksInFlight.current === 0) setIsAuthChecking(false);
      setIsAuthReady(true);
    }
  }, []);

  useEffect(() => {
    refreshUser();

    // `storage` fires in other tabs; AUTH_EVENT covers this tab. Without these
    // listeners a failed refresh cleared storage but left the navbar signed in.
    const onChange = () => {
      refreshUser();
    };
    window.addEventListener(AUTH_EVENT, onChange);
    window.addEventListener('storage', onChange);
    return () => {
      window.removeEventListener(AUTH_EVENT, onChange);
      window.removeEventListener('storage', onChange);
    };
  }, [refreshUser]);

  const logout = useCallback(() => {
    setUser(null);
    setIsLoggedIn(false);
    // Clear storage before navigating: the revoke request is best-effort and
    // must never keep the person on a protected page (that was the logout bug
    // on /dashboard — the page stayed until a manual reload).
    void doLogout();
    if (typeof window !== 'undefined') {
      // The login screen itself lives on the account app now; return to the
      // astrology home after any subsequent login instead of stranding the
      // person on the account app's signed-in screen.
      window.location.replace(buildLoginUrl('/', 'logged_out'));
    }
  }, []);

  return (
    <AuthContext.Provider
      value={{ user, isLoggedIn, isAuthReady, isAuthChecking, logout, refreshUser }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export const useAuth = () => useContext(AuthContext);

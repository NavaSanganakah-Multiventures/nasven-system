'use client';

// NASVEN Cowork — Auth context (user state + auto SSO hydration + logout)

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
  clearAuthState,
  getAccessToken,
  getStoredUser,
  setStoredUser,
  refreshAuthSession,
  wasRefreshRejected,
} from '@/lib/api-client';

// Cowork dead-session rule: these auth error codes mean the credential is
// GONE (mirror of api-client AUTH_ERROR_CODES). A fetchMe rejection with one
// of them must clear state and show the guest login screen — never keep a
// zombie logged-in workspace alive on a stored profile (workspace rendered
// while every API call 401'd raw).
const AUTH_DEAD_CODES = new Set([
  'INVALID_TOKEN',
  'TOKEN_EXPIRED',
  'MISSING_CREDENTIALS',
  'UNAUTHORIZED',
  'SESSION_EXPIRED',
  'SESSION_ABSOLUTE_EXPIRED',
  'SESSION_INACTIVE',
  'SESSION_INACTIVE_EXPIRED',
  'SESSION_REVOKED',
  'SESSION_REQUIRED',
  'INVALID_API_KEY',
  'API_KEY_REVOKED',
]);
import { buildOidcLogoutUrl } from '@/lib/oidc';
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
  /** True once logout has started so protected routes never redirect back to /login mid-logout. */
  isLoggingOut: boolean;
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
  // Several checks can overlap (mount + AUTH_EVENT + a login finishing); the
  // flag must only clear when the last one settles.
  const checksInFlight = useRef(0);

  const refreshUser = useCallback(async () => {
    if (loggingOutRef.current) return;
    checksInFlight.current += 1;
    setIsAuthChecking(true);
    try {
      let token = getAccessToken();
      const stored = getStoredUser<AuthUser>();

      // No stored access token (fresh tab, or a cookie-only SSO session from
      // the account app): mint one from the HttpOnly refresh cookie before
      // deciding the person is signed out. The api-client latches the
      // no-cookie outcome, so guests do not re-hit the endpoint per check.
      if (!token) {
        token = await refreshAuthSession();
      }

      if (loggingOutRef.current) return;

      if (!token) {
        // Transient refresh failure (gateway unreachable) must not sign the
        // person out when a stored profile remains: a definitive rejection
        // clears storage inside refreshAuthSession, so a fresh read plus the
        // rejected flag distinguishes the two — same fallback as below.
        const stillStored = getStoredUser<AuthUser>();
        if (!wasRefreshRejected() && stillStored) {
          console.warn('[cowork] cookie refresh failed transiently; keeping stored identity');
          setUser(stillStored);
          setIsLoggedIn(true);
          return;
        }
        setUser(null);
        setIsLoggedIn(false);
        return;
      }

      // Always verify. The old short-circuit trusted whatever was in
      // localStorage, so an expired access token looked like a live login until
      // the next API call failed.
      const res = await fetchMe();
      if (loggingOutRef.current) return;
      if (res.success && res.data?.user) {
        const fetchedUser = res.data.user;
        setStoredUser<AuthUser>(fetchedUser);
        setUser(fetchedUser);
        setIsLoggedIn(true);
        return;
      }

      // Cowork dead-session rule: a definitive auth rejection (dead code or
      // the missing/malformed Authorization message) means the credential
      // is GONE — clear everything and fall through to the guest login
      // screen. Keeping the stored-profile fallback here trapped users in
      // a zombie workspace after signing out on another NASVEN app: every
      // call 401'd with the raw backend sentence and no way back to login.
      const deadCode = res.error?.code;
      const deadMsg = res.error?.message || '';
      if ((deadCode && AUTH_DEAD_CODES.has(deadCode)) || deadMsg.includes('Authorization header')) {
        clearAuthState();
        setUser(null);
        setIsLoggedIn(false);
        return;
      }

      // Only a credential that is actually gone means "logged out". When the
      // refresh endpoint definitively rejects a token it clears storage, so a
      // stored credential here means this failure came from the gateway, a
      // timeout or one specific endpoint — not from a dead session. Treating
      // that as a logout is what produced the login -> dashboard -> login loop.
      const stillHasCredential = Boolean(getAccessToken() || getStoredUser<AuthUser>());
      if (stillHasCredential) {
        console.warn(
          '[cowork] session check failed but credential is intact:',
          res.error?.code || 'UNKNOWN_ERROR'
        );
        const fallbackUser: AuthUser = stored || {
          id: '',
          name: 'NASVEN उपयोगकर्ता',
          email: '',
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
      if (checksInFlight.current === 0) {
        setIsAuthChecking(false);
        // Ready only when the LAST overlapping check settled (the comment on
        // isAuthReady says "first", but with overlapping checks a still-running
        // one must not be gated as finished).
        setIsAuthReady(true);
      }
    }
  }, []);

  useEffect(() => {
    // Skip the bootstrap check on the OIDC callback page: it would race the
    // code exchange for the same device session (cookie-jar last-writer-wins).
    // The callback page itself calls refreshUser() after the exchange.
    const isOidcCallback =
      typeof window !== 'undefined' && window.location.pathname.startsWith('/auth/callback');
    const id = isOidcCallback
      ? undefined
      : window.setTimeout(() => {
          void refreshUser();
        }, 0);

    // `storage` fires in other tabs; AUTH_EVENT covers this tab. Without these
    // listeners a failed refresh cleared storage but left the navbar signed in.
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

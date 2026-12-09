'use client';

/**
 * One place that turns a dead session into a login redirect.
 *
 * The API client raises `SESSION_EXPIRED_EVENT` after it has cleared the stale
 * credential. Keeping the redirect here (instead of inside `fetch`) means the
 * event can fire from any call, in any component, and the person still lands on
 * the login page with a safe `next` path — never on a raw 401 sentence.
 *
 * The redirect is limited to protected pages: a visitor with an expired SSO
 * cookie may open the homepage or any tool anonymously, and bouncing them to
 * /login just because a background session check failed is wrong. On public
 * pages the event only updates the navbar to the guest state.
 */

import { useEffect } from 'react';
import { usePathname } from 'next/navigation';
import { SESSION_EXPIRED_EVENT, buildLoginUrl } from '@/lib/api-client';
import { isProtectedPath } from '@/lib/auth-routes';
import { useAuth } from './AuthProvider';

export default function SessionExpiredRedirect() {
  const pathname = usePathname();
  const { isLoggingOut } = useAuth();

  useEffect(() => {
    const onExpired = (event: Event) => {
      // Never redirect to /login while an explicit logout is tearing down SSO.
      if (isLoggingOut) return;
      // Public pages never redirect. Login and registration are where we are
      // sending people; never loop.
      if (!isProtectedPath(pathname)) return;
      if (pathname.startsWith('/login') || pathname.startsWith('/register')) return;

      const detail = (event as CustomEvent<{ returnTo?: string }>).detail;
      const returnTo = detail?.returnTo || `${pathname}${window.location.search}`;
      // Login lives on the account app — a full navigation is required.
      window.location.replace(buildLoginUrl(returnTo, 'session_expired'));
    };

    window.addEventListener(SESSION_EXPIRED_EVENT, onExpired);
    return () => window.removeEventListener(SESSION_EXPIRED_EVENT, onExpired);
  }, [pathname, isLoggingOut]);

  return null;
}

'use client';

// Cowork's dead-session handler (adapted from astrology's
// SessionExpiredRedirect): every page of this app is protected, so any
// SESSION_EXPIRED_EVENT sends the person to the local /login handoff
// (account.nasven.com OIDC) — never leaving a raw 401 banner on screen
// with no way back in. Without this mount, the extraction from astrology
// lost the safety net and a dead session trapped users in the workspace.

import { useEffect } from 'react';
import { usePathname } from 'next/navigation';
import { SESSION_EXPIRED_EVENT, buildLoginUrl } from '@/lib/api-client';
import { useAuth } from './AuthProvider';

export default function SessionExpiredRedirect() {
  const pathname = usePathname();
  const { isLoggingOut } = useAuth();

  useEffect(() => {
    const onExpired = (event: Event) => {
      // Never redirect to /login while an explicit logout is tearing down SSO.
      if (isLoggingOut) return;
      // Login and the OIDC callback are where we are sending people; never loop.
      if (pathname.startsWith('/login') || pathname.startsWith('/auth/callback')) return;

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

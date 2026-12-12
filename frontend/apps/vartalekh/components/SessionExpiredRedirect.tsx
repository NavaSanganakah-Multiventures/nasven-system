'use client';

/**
 * One place that turns a dead session into a login redirect (astrology
 * pattern). The API client raises SESSION_EXPIRED_EVENT after clearing the
 * stale credential; this component redirects only on protected (/dashboard)
 * pages, never on public reading pages and never mid-logout.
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
      if (isLoggingOut) return;
      if (!isProtectedPath(pathname)) return;
      if (pathname.startsWith('/login') || pathname.startsWith('/register')) return;

      const detail = (event as CustomEvent<{ returnTo?: string }>).detail;
      const returnTo = detail?.returnTo || `${pathname}${window.location.search}`;
      window.location.replace(buildLoginUrl(returnTo, 'session_expired'));
    };

    window.addEventListener(SESSION_EXPIRED_EVENT, onExpired);
    return () => window.removeEventListener(SESSION_EXPIRED_EVENT, onExpired);
  }, [pathname, isLoggingOut]);

  return null;
}

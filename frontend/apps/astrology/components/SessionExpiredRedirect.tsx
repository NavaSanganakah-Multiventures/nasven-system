'use client';

/**
 * One place that turns a dead session into a login redirect.
 *
 * The API client raises `SESSION_EXPIRED_EVENT` after it has cleared the stale
 * credential. Keeping the redirect here (instead of inside `fetch`) means the
 * event can fire from any call, in any component, and the person still lands on
 * the login page with a safe `next` path — never on a raw 401 sentence.
 */

import { useEffect } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { SESSION_EXPIRED_EVENT, buildLoginUrl } from '@/lib/api-client';

export default function SessionExpiredRedirect() {
  const router = useRouter();
  const pathname = usePathname();

  useEffect(() => {
    const onExpired = (event: Event) => {
      // Login and registration are where we are sending people; never loop.
      if (pathname.startsWith('/login') || pathname.startsWith('/register')) return;

      const detail = (event as CustomEvent<{ returnTo?: string }>).detail;
      const returnTo = detail?.returnTo || `${pathname}${window.location.search}`;
      router.replace(buildLoginUrl(returnTo));
    };

    window.addEventListener(SESSION_EXPIRED_EVENT, onExpired);
    return () => window.removeEventListener(SESSION_EXPIRED_EVENT, onExpired);
  }, [pathname, router]);

  return null;
}

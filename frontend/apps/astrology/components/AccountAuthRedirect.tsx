'use client';

// Astrology NASA — OpenID Connect (OIDC) handoff screen.
// Redirects /login -> /api/v1/oauth/authorize (PKCE) and /register -> account/register
// with return_to pointing back to the OIDC authorize transaction.

import { useEffect, useState } from 'react';
import { buildOidcEntryUrl } from '@/lib/oidc';

export default function AccountAuthRedirect({
  path,
  withReturnTo,
}: {
  path: '/login' | '/register' | '/forgot-password';
  withReturnTo: boolean;
}) {
  const [href, setHref] = useState('#');

  useEffect(() => {
    let active = true;
    const params = new URLSearchParams(window.location.search);
    buildOidcEntryUrl({
      path,
      next: withReturnTo ? params.get('next') : null,
      defaultNext: path === '/forgot-password' ? undefined : '/dashboard',
    }).then((url) => {
      if (!active) return;
      setHref(url);
      window.location.replace(url);
    });
    return () => {
      active = false;
    };
  }, [path, withReturnTo]);

  const heading =
    path === '/login'
      ? 'लॉगिन कीजिए'
      : path === '/register'
        ? 'नया खाता बनाइए'
        : 'पासवर्ड भूल गए?';

  return (
    <main className="mx-auto max-w-md px-4 py-16">
      <div className="rounded-xl border border-slate-800 bg-slate-900/40 p-8 text-center">
        <h1 className="mb-2 text-base font-semibold text-white">{heading}</h1>
        <p className="text-sm text-slate-300">NASVEN OpenID सेवा पर भेजा जा रहा है…</p>
        <a
          href={href}
          className="mt-4 inline-block rounded-lg bg-amber-500 px-4 py-2 text-sm font-semibold text-accent-contrast"
        >
          आगे बढ़ें
        </a>
      </div>
    </main>
  );
}

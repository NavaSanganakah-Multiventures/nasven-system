'use client';

// VartaLekh — OpenID Connect (OIDC) handoff screen (astrology pattern).
// /login -> /api/v1/oauth/authorize (PKCE), /register -> account/register
// with return_to pointing back to the OIDC authorize transaction,
// /forgot-password -> account/forgot-password.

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
      defaultNext: path === '/forgot-password' ? undefined : '/dashboard/overview',
    }).then((url) => {
      if (!active) return;
      setHref(url);
      window.location.replace(url);
    });
    return () => {
      active = false;
    };
  }, [path, withReturnTo]);

  return (
    <main className="mx-auto max-w-md px-4 py-16">
      <div className="rounded-xl border border-line bg-surface p-8 text-center shadow-sm">
        <p className="text-sm text-text-soft">NASVEN OpenID सेवा पर भेजा जा रहा है…</p>
        <a
          href={href}
          className="mt-4 inline-block rounded-lg bg-foreground px-4 py-2 text-sm font-semibold text-accent-contrast hover:bg-purple-600"
        >
          आगे बढ़ें
        </a>
      </div>
    </main>
  );
}

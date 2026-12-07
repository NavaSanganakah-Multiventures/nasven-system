'use client';

// Astrology NASA — auth-screen handoff.
//
// Login, registration and password recovery are account-app surfaces
// (account.nasven.com); this app only consumes the SSO session they create.
// The local /login, /register and /forgot-password routes therefore exist
// solely as redirects: old links and bookmarks keep working, any ?next= /
// ?reason= params are carried across (next becomes the account app's
// allowlisted return_to), and every actual auth form lives on the account.

import { useEffect, useState } from 'react';
import { buildAccountAuthUrl } from '@/lib/api-client';

export default function AccountAuthRedirect({
  path,
  withReturnTo,
}: {
  path: '/login' | '/register' | '/forgot-password';
  withReturnTo: boolean;
}) {
  const [href, setHref] = useState('#');

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const url = buildAccountAuthUrl(path, {
      next: withReturnTo ? params.get('next') : null,
      reason: path === '/login' ? params.get('reason') : null,
      defaultNext: path === '/forgot-password' ? undefined : '/dashboard',
    });
    setHref(url);
    window.location.replace(url);
  }, [path, withReturnTo]);

  return (
    <main className="mx-auto max-w-md px-4 py-16">
      <div className="rounded-xl border border-slate-800 bg-slate-900/40 p-8 text-center">
        <p className="text-sm text-slate-300">NASVEN Account पर भेजा जा रहा है…</p>
        <a
          href={href}
          className="mt-4 inline-block rounded-lg bg-amber-500 px-4 py-2 text-sm font-semibold text-black"
        >
          आगे बढ़ें
        </a>
      </div>
    </main>
  );
}

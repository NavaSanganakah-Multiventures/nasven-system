'use client';

// Shared OIDC handoff screen for /login, /register and /forgot-password.
// Builds the PKCE authorize URL (or the account-app registration form) and
// replaces the current page, so the address bar never shows a dead route.

import { useEffect, useState } from 'react';
import { Sparkles } from 'lucide-react';
import { buildOidcEntryUrl } from '@/lib/oidc';

export default function AuthHandoff({
  path,
  defaultNext,
}: {
  path: '/login' | '/register' | '/forgot-password';
  defaultNext?: string;
}) {
  const [href, setHref] = useState('#');

  useEffect(() => {
    let active = true;
    const params = new URLSearchParams(window.location.search);
    buildOidcEntryUrl({
      path,
      next: path === '/forgot-password' ? null : params.get('next'),
      defaultNext,
    }).then((url) => {
      if (!active) return;
      setHref(url);
      window.location.replace(url);
    });
    return () => {
      active = false;
    };
  }, [path, defaultNext]);

  return (
    <main className="mx-auto max-w-md px-4 py-16">
      <div className="trust-card p-8 text-center">
        <Sparkles className="mx-auto mb-3 h-9 w-9 text-[var(--accent)]" />
        <p className="text-sm text-[var(--text-muted)]">
          सुरक्षित NASVEN साइन-इन पर भेजा जा रहा है…
        </p>
        <a href={href} className="btn-primary mt-5 inline-block">
          आगे बढ़ें
        </a>
      </div>
    </main>
  );
}

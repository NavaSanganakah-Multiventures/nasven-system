"use client";

// Publisher CTA — self-service onboarding entry used across public pages.
// Logged out: register (primary) / login (secondary) via central OIDC.
// Logged in without a vartalekh username: send to the write page, whose
// inline banner collects the @username before publishing.
// Logged in with username: straight to the editor.
// Safe outside AuthProvider (context has a logged-out default).

import { useState } from 'react';
import Link from 'next/link';
import { PenLine } from 'lucide-react';
import { useAuth } from './AuthProvider';
import { buildOidcEntryUrl } from '@/lib/oidc';

const SIZE_CLS = {
  sm: 'px-4 py-2 text-sm',
  md: 'px-5 py-2.5 text-sm',
  lg: 'px-8 py-3.5 text-base',
} as const;

export default function PublisherCta({
  size = 'md',
  showLoginLink = true,
}: {
  size?: keyof typeof SIZE_CLS;
  showLoginLink?: boolean;
}) {
  const { user, isLoggedIn, isAuthReady } = useAuth();
  const [busy, setBusy] = useState(false);

  const primaryCls = `inline-flex items-center justify-center gap-2 bg-foreground text-accent-contrast rounded-xl font-bold hover:bg-purple-600 transition-all shadow-lg shadow-gray-200 hover:shadow-purple-100 disabled:opacity-50 ${SIZE_CLS[size]}`;

  if (!isAuthReady) {
    return (
      <span className="inline-flex">
        <button type="button" disabled className={primaryCls}>
          लोड हो रहा है…
        </button>
      </span>
    );
  }

  if (!isLoggedIn) {
    const go = async (path: '/register' | '/login') => {
      setBusy(true);
      try {
        const url = await buildOidcEntryUrl({
          path,
          next: '/dashboard/write',
          defaultNext: '/dashboard/write',
        });
        window.location.href = url;
      } catch {
        setBusy(false);
      }
    };
    return (
      <span className="inline-flex flex-wrap items-center justify-center gap-4">
        <button type="button" disabled={busy} onClick={() => go('/register')} className={primaryCls}>
          <PenLine size={16} />
          {busy ? 'NASVEN सेवा पर भेजा जा रहा है…' : 'प्रकाशक बनें'}
        </button>
        {showLoginLink && (
          <button
            type="button"
            disabled={busy}
            onClick={() => go('/login')}
            className="text-sm font-bold text-purple-600 hover:text-purple-800 disabled:opacity-50"
          >
            लॉगिन करें
          </button>
        )}
      </span>
    );
  }

  // Best-effort fallback: if the profile fetch transiently fails, fetchMe's merge can leave username null, so this CTA may show the set-username variant.
  // Safe either way: on the write page, saving the same username again returns 200 (backend excludes the caller's own row from the uniqueness clash).
  const hasUsername = Boolean(user?.username?.trim());
  return (
    <span className="inline-flex">
      <Link href="/dashboard/write" className={primaryCls}>
        <PenLine size={16} />
        {hasUsername ? 'लेख लिखें' : 'अपना publisher नाम तय करें'}
      </Link>
    </span>
  );
}

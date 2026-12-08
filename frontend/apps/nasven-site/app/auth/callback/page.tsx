'use client';

import { Suspense, useEffect, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { completeSiteOidcCallback } from '@/lib/oidc';

function CallbackInner() {
  const params = useSearchParams();
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    completeSiteOidcCallback(new URLSearchParams(params.toString()))
      .then((res) => {
        if (!active) return;
        if (res.ok) window.location.replace('/');
        else setError(res.message);
      })
      .catch(() => {
        if (active) setError('Network error during OpenID sign-in.');
      });
    return () => {
      active = false;
    };
  }, [params]);

  return (
    <main className="min-h-screen bg-[#070b14] text-slate-100 flex items-center justify-center p-4">
      <div className="w-full max-w-md rounded-2xl border border-slate-800 bg-[#090e1a] p-8 text-center">
        {error ? (
          <>
            <h1 className="text-lg font-semibold text-red-300">OpenID Sign-In Failed</h1>
            <p className="mt-2 text-sm text-slate-300">{error}</p>
            <Link
              href="/"
              className="mt-5 inline-block rounded-xl bg-cyan-500 px-5 py-2.5 text-sm font-semibold text-slate-950"
            >
              Return Home
            </Link>
          </>
        ) : (
          <p className="text-sm text-cyan-200">Verifying NASVEN OpenID Connect session…</p>
        )}
      </div>
    </main>
  );
}

export default function SiteOidcCallbackPage() {
  return (
    <Suspense fallback={null}>
      <CallbackInner />
    </Suspense>
  );
}

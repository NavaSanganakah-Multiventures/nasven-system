'use client';

import { Suspense, useEffect, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { completeOidcCallback } from '@/lib/oidc';

function CallbackInner() {
  const params = useSearchParams();
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    completeOidcCallback(new URLSearchParams(params.toString()))
      .then((res) => {
        if (!active) return;
        if (res.ok) window.location.replace('/auth');
        else setError(res.message);
      })
      .catch(() => {
        if (active) setError('OpenID सत्यापन के दौरान नेटवर्क त्रुटि हुई।');
      });
    return () => {
      active = false;
    };
  }, [params]);

  return (
    <main className="min-h-screen bg-background text-slate-100 flex items-center justify-center p-4">
      <div className="w-full max-w-md rounded-2xl border border-amber-500/30 bg-surface p-8 text-center">
        {error ? (
          <>
            <h1 className="text-lg font-semibold text-red-300">प्रमाणीकरण विफल</h1>
            <p className="mt-2 text-sm text-slate-300">{error}</p>
            <Link
              href="/auth"
              className="mt-5 inline-block rounded-xl bg-amber-500 px-5 py-2.5 text-sm font-bold text-accent-contrast"
            >
              पुनः प्रयास करें
            </Link>
          </>
        ) : (
          <p className="text-sm text-amber-200">NASVEN OpenID सत्र सत्यापित हो रहा है…</p>
        )}
      </div>
    </main>
  );
}

export default function YagyaOidcCallbackPage() {
  return (
    <Suspense fallback={null}>
      <CallbackInner />
    </Suspense>
  );
}

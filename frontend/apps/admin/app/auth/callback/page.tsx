'use client';

import { Suspense, useEffect, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { completeAdminOidcCallback, startAdminOidcLogin } from '@/lib/oidc';

function CallbackInner() {
  const params = useSearchParams();
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    completeAdminOidcCallback(new URLSearchParams(params.toString()))
      .then((res) => {
        if (!active) return;
        if (res.ok) window.location.replace('/');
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
    <main className="min-h-screen bg-background text-foreground flex items-center justify-center p-4">
      <div className="w-full max-w-md rounded-2xl border border-amber-500/30 bg-surface p-8 text-center">
        {error ? (
          <>
            <h1 className="text-lg font-semibold text-rose-400">सुपरएडमिन OpenID सत्यापन विफल</h1>
            <p className="mt-2 text-sm text-text-soft">{error}</p>
            <div className="mt-5 flex justify-center gap-3">
              <button
                type="button"
                onClick={() => void startAdminOidcLogin()}
                className="rounded-xl bg-amber-500 px-4 py-2 text-xs font-bold text-background"
              >
                पुनः लॉगिन करें
              </button>
              <Link
                href="/"
                className="rounded-xl border border-line-strong px-4 py-2 text-xs text-text-soft"
              >
                वापस जाएँ
              </Link>
            </div>
          </>
        ) : (
          <p className="text-sm text-amber-300">सुपरएडमिन OpenID सत्र सत्यापित हो रहा है…</p>
        )}
      </div>
    </main>
  );
}

export default function AdminOidcCallbackPage() {
  return (
    <Suspense fallback={null}>
      <CallbackInner />
    </Suspense>
  );
}

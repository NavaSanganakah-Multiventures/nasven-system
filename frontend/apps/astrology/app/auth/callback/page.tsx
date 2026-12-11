'use client';

import { Suspense, useEffect, useRef, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { completeOidcCallback } from '@/lib/oidc';
import { useAuth } from '@/components/AuthProvider';

function safeLocalPath(raw: string): string {
  if (!raw || !raw.startsWith('/') || raw.startsWith('//')) return '/dashboard';
  return raw;
}

function CallbackInner() {
  const router = useRouter();
  const params = useSearchParams();
  const { refreshUser } = useAuth();
  const [error, setError] = useState<string | null>(null);
  const exchangedRef = useRef<string | null>(null);

  useEffect(() => {
    const queryStr = params.toString();
    if (exchangedRef.current === queryStr) return;
    exchangedRef.current = queryStr;
    completeOidcCallback(new URLSearchParams(queryStr)).then(async (result) => {
      if (result.ok) {
        await refreshUser();
        router.replace(safeLocalPath(result.next));
      } else {
        setError(result.message);
      }
    });
  }, [params, refreshUser, router]);

  if (error) {
    return (
      <main className="mx-auto max-w-md px-4 py-16">
        <div className="rounded-xl border border-red-500/30 bg-slate-900/60 p-8 text-center">
          <h1 className="text-lg font-semibold text-red-300">OpenID लॉगिन पूर्ण नहीं हो सका</h1>
          <p className="mt-2 text-sm text-slate-300">{error}</p>
          <div className="mt-5 flex justify-center gap-3">
            <Link
              href="/login"
              className="rounded-lg bg-amber-500 px-4 py-2 text-sm font-semibold text-black hover:bg-amber-400"
            >
              पुनः लॉगिन करें
            </Link>
            <Link
              href="/"
              className="rounded-lg border border-slate-700 px-4 py-2 text-sm text-slate-300 hover:text-white"
            >
              मुखपृष्ठ
            </Link>
          </div>
        </div>
      </main>
    );
  }

  return (
    <main className="mx-auto max-w-md px-4 py-16">
      <div className="rounded-xl border border-slate-800 bg-slate-900/40 p-8 text-center">
        <p className="text-sm text-slate-300">OpenID सत्र सत्यापित किया जा रहा है…</p>
      </div>
    </main>
  );
}

export default function OidcCallbackPage() {
  return (
    <Suspense fallback={null}>
      <CallbackInner />
    </Suspense>
  );
}

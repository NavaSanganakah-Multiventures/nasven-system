'use client';

import { Suspense, useEffect, useRef, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { completeOidcCallback } from '@/lib/oidc';
import { useAuth } from '@/components/AuthProvider';

function safeLocalPath(raw: string): string {
  if (!raw || !raw.startsWith('/') || raw.startsWith('//') || raw.includes('\\') || /[\u0000-\u001F\u007F]/.test(raw)) return '/dashboard/overview';
  return raw;
}

function CallbackInner() {
  const router = useRouter();
  const params = useSearchParams();
  const { refreshUser } = useAuth();
  const [error, setError] = useState<string | null>(null);
  const inflightRef = useRef<{
    key: string;
    promise: ReturnType<typeof completeOidcCallback>;
  } | null>(null);

  useEffect(() => {
    let active = true;
    const queryStr = params.toString();
    if (!inflightRef.current || inflightRef.current.key !== queryStr) {
      inflightRef.current = {
        key: queryStr,
        promise: completeOidcCallback(new URLSearchParams(queryStr)),
      };
    }
    inflightRef.current.promise
      .then(async (result) => {
        if (!active) return;
        if (result.ok) {
          await refreshUser();
          if (active) router.replace(safeLocalPath(result.next));
        } else {
          setError(result.message);
        }
      })
      .catch((err: unknown) => {
        if (active) {
          setError(err instanceof Error ? err.message : 'OpenID लॉगिन पूर्ण नहीं हो सका');
        }
      });
    return () => {
      active = false;
    };
  }, [params, refreshUser, router]);

  if (error) {
    return (
      <main className="mx-auto max-w-md px-4 py-16">
        <div className="rounded-xl border border-red-200 bg-surface p-8 text-center shadow-sm">
          <h1 className="text-lg font-semibold text-red-600">OpenID लॉगिन पूर्ण नहीं हो सका</h1>
          <p className="mt-2 text-sm text-text-soft">{error}</p>
          <div className="mt-5 flex justify-center gap-3">
            <Link
              href="/login"
              className="rounded-lg bg-foreground px-4 py-2 text-sm font-semibold text-accent-contrast hover:bg-purple-600"
            >
              पुनः लॉगिन करें
            </Link>
            <Link
              href="/"
              className="rounded-lg border border-line px-4 py-2 text-sm text-text-soft hover:text-purple-600"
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
      <div className="rounded-xl border border-line bg-surface p-8 text-center shadow-sm">
        <p className="text-sm text-text-soft">OpenID सत्र सत्यापित किया जा रहा है…</p>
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

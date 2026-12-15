'use client';

import { Suspense, useEffect, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { completeOidcCallback } from '@/lib/oidc';
import { useAuth } from '@/components/AuthProvider';

function safeLocalPath(raw: string): string {
  if (!raw || !raw.startsWith('/') || raw.startsWith('//') || raw.includes('\\') || /[\u0000-\u001F\u007F]/.test(raw)) return '/portal';
  return raw;
}

function CallbackInner() {
  const router = useRouter();
  const params = useSearchParams();
  const { refreshUser } = useAuth();
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    completeOidcCallback(new URLSearchParams(params.toString())).then(async (result) => {
      if (!active) return;
      if (result.ok) {
        await refreshUser();
        router.replace(safeLocalPath(result.next));
      } else {
        setError(result.message);
      }
    });
    return () => {
      active = false;
    };
  }, [params, refreshUser, router]);

  if (error) {
    return (
      <main className="mx-auto max-w-md px-4 py-16">
        <div className="trust-card border-red-200 p-8 text-center">
          <h1 className="text-lg font-bold text-red-600">साइन-इन पूरा नहीं हो सका</h1>
          <p className="mt-2 text-sm text-[var(--text-muted)]">{error}</p>
          <div className="mt-5 flex justify-center gap-3">
            <Link href="/login" className="btn-primary text-sm">
              दोबारा लॉगिन करें
            </Link>
            <Link href="/" className="btn-outline text-sm">
              होम पर जाएँ
            </Link>
          </div>
        </div>
      </main>
    );
  }

  return (
    <main className="mx-auto max-w-md px-4 py-16">
      <div className="trust-card p-8 text-center">
        <p className="text-sm text-[var(--text-muted)]">साइन-इन पूरा किया जा रहा है…</p>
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

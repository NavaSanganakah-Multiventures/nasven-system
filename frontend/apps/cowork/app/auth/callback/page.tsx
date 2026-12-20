'use client';

import { Suspense, useEffect, useRef, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { completeOidcCallback } from '@/lib/oidc';
import { useAuth } from '@/components/AuthProvider';

function safeLocalPath(raw: string): string {
  if (!raw || !raw.startsWith('/') || raw.startsWith('//') || raw.includes('\\') || /[\u0000-\u001F\u007F]/.test(raw)) return '/';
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
      <div className="cw-root">
        <main id="main-content" className="cw-screen">
          <div className="cw-guest cw-authcard" role="alert">
            <h1 className="cw-authtitle">OpenID लॉगिन पूर्ण नहीं हो सका</h1>
            <p className="cw-authtext">{error}</p>
            <div className="cw-guestactions cw-authactions">
              <Link href="/login" className="cw-accent">
                पुनः लॉगिन करें
              </Link>
              <Link href="/" className="cw-ghost">
                मुखपृष्ठ
              </Link>
            </div>
          </div>
        </main>
      </div>
    );
  }

  return (
    <div className="cw-root">
      <main
        id="main-content"
        className="cw-screen"
        aria-busy="true"
        aria-live="polite"
      >
        <div className="cw-loading">
          <span className="cw-spinner" aria-hidden="true" />
          <span>OpenID सत्र सत्यापित किया जा रहा है…</span>
        </div>
      </main>
    </div>
  );
}

export default function OidcCallbackPage() {
  return (
    <Suspense
      fallback={
        <div className="cw-root">
          <main id="main-content" className="cw-screen" aria-busy="true" aria-live="polite">
            <div className="cw-loading">
              <span className="cw-spinner" aria-hidden="true" />
              <span>OpenID सत्र सत्यापित किया जा रहा है…</span>
            </div>
          </main>
        </div>
      }
    >
      <CallbackInner />
    </Suspense>
  );
}

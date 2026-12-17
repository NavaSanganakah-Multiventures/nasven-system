'use client';

// Central OIDC login: there is no local password/OTP form in this app.
// Sign-in goes through account.nasven.com (Authorization Code + PKCE) and
// returns to /auth/callback. A user who is already signed in is sent
// straight to the dashboard (or the safe `next` return path).

import { Suspense, useEffect, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { buildOidcEntryUrl } from '@/lib/oidc';
import { useAuth } from '@/components/AuthProvider';

function safeNext(raw: string | null): string {
  if (!raw || !raw.startsWith('/') || raw.startsWith('//') || raw.includes('\\') || /[\u0000-\u001F\u007F]/.test(raw)) return '/dashboard/overview';
  if (
    raw.startsWith('/login') ||
    raw.startsWith('/register') ||
    raw.startsWith('/forgot-password') ||
    raw.startsWith('/auth/callback')
  ) {
    return '/dashboard/overview';
  }
  return raw;
}

function LoginInner() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { isLoggedIn, isAuthReady, isAuthChecking } = useAuth();
  const [entryUrl, setEntryUrl] = useState('#');
  const [registerUrl, setRegisterUrl] = useState('#');
  const [forgotUrl, setForgotUrl] = useState('#');
  const [busy, setBusy] = useState(false);
  const next = safeNext(searchParams.get('next'));

  useEffect(() => {
    if (isAuthReady && !isAuthChecking && isLoggedIn) {
      router.replace(next);
    }
  }, [isAuthReady, isAuthChecking, isLoggedIn, next, router]);

  useEffect(() => {
    let active = true;
    buildOidcEntryUrl({ path: '/login', next, defaultNext: '/dashboard/overview' }).then((url) => {
      if (active) setEntryUrl(url);
    });
    buildOidcEntryUrl({ path: '/register', next, defaultNext: '/dashboard/overview' }).then((url) => {
      if (active) setRegisterUrl(url);
    });
    buildOidcEntryUrl({ path: '/forgot-password' }).then((url) => {
      if (active) setForgotUrl(url);
    });
    return () => {
      active = false;
    };
  }, [next]);

  const go = (url: string) => {
    setBusy(true);
    window.location.href = url;
  };

  return (
    <main className="min-h-screen flex items-center justify-center bg-background py-12 px-4 selection:bg-purple-200">
      <div className="max-w-md w-full space-y-8 bg-surface p-6 sm:p-10 rounded-2xl shadow-xl border border-surface-2 text-center">
        <div>
          <h1 className="text-3xl font-bold text-foreground font-space tracking-tight">
            Varta<span className="text-purple-600">Lekh</span> में लॉगिन करें
          </h1>
          <p className="mt-2 text-sm text-muted">
            नए publisher हैं? मुफ़्त NASVEN खाता बनाएँ — एक खाता, सारी NASVEN sites।
          </p>
        </div>

        <button
          type="button"
          disabled={busy || registerUrl === '#'}
          onClick={() => go(registerUrl)}
          className="w-full flex justify-center py-3 px-4 rounded-xl text-sm font-bold text-accent-contrast bg-foreground hover:bg-purple-600 transition-colors disabled:opacity-50 shadow-sm"
        >
          {busy ? 'NASVEN सेवा पर भेजा जा रहा है…' : 'मुफ़्त NASVEN खाता बनाएँ'}
        </button>

        <button
          type="button"
          disabled={busy || entryUrl === '#'}
          onClick={() => go(entryUrl)}
          className="w-full flex justify-center py-3 px-4 rounded-xl text-sm font-bold border border-line-strong bg-surface text-foreground hover:border-purple-500 hover:text-purple-700 transition-colors disabled:opacity-50"
        >
          लॉगिन करें
        </button>

        <p className="text-sm text-muted">
          पासवर्ड भूल गए?{' '}
          <a
            href={forgotUrl}
            className="font-bold text-purple-600 hover:text-purple-800"
          >
            पासवर्ड पुनः प्राप्त करें
          </a>
        </p>
      </div>
    </main>
  );
}

export default function LoginPage() {
  return (
    <Suspense fallback={null}>
      <LoginInner />
    </Suspense>
  );
}

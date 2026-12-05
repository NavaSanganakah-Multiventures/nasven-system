'use client';

// Astrology NASA — Login page

import { useState, useEffect, FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { loginAccount } from '@/lib/auth';
import { useAuth } from '@/components/AuthProvider';

/** Only same-origin paths are accepted, so `?next=` cannot become an open redirect. */
function safeNext(raw: string | null): string {
  if (!raw || !raw.startsWith('/') || raw.startsWith('//')) return '/dashboard';
  return raw;
}

export default function LoginPage() {
  const router = useRouter();
  const { refreshUser } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [nextPath, setNextPath] = useState('/dashboard');
  const [notice, setNotice] = useState('');

  // Read the query string on the client so the page stays statically renderable
  // and `useSearchParams` does not force a Suspense boundary.
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    setNextPath(safeNext(params.get('next')));
    if (params.get('reason') === 'session_expired') {
      setNotice('आपका सत्र समाप्त हो गया है। कृपया पुनः लॉगिन करें।');
    }
  }, []);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    const res = await loginAccount(email, password);
    setLoading(false);
    if (res.success) {
      refreshUser();
      router.replace(nextPath);
    } else {
      setError(res.error?.message || 'लॉगिन विफल रहा।');
    }
  };

  const inputCls =
    'w-full rounded-lg border border-slate-700 bg-slate-900/60 px-3 py-2.5 text-sm text-slate-100 outline-none focus:border-amber-500';

  return (
    <main className="mx-auto max-w-md px-4 py-16">
      <div className="rounded-xl border border-slate-800 bg-slate-900/40 p-8">
        <h1 className="mb-1 text-2xl font-bold text-white">लॉगिन</h1>
        <p className="mb-6 text-sm text-slate-400">अपने NASVEN Jyotish खाते में प्रवेश करें।</p>

        {notice && !error && (
          <div className="mb-4 rounded-lg border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-sm text-amber-200">
            {notice}
          </div>
        )}

        {error && (
          <div className="mb-4 rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-2 text-sm text-red-300">
            {error}
          </div>
        )}

        <form onSubmit={submit} className="space-y-4">
          <label className="block">
            <span className="mb-1 block text-xs text-slate-400">ईमेल</span>
            <input type="email" className={inputCls} value={email} onChange={(e) => setEmail(e.target.value)} required />
          </label>
          <label className="block">
            <span className="mb-1 block text-xs text-slate-400">पासवर्ड</span>
            <input type="password" className={inputCls} value={password} onChange={(e) => setPassword(e.target.value)} required minLength={8} />
          </label>
          <button
            type="submit"
            disabled={loading}
            className="w-full rounded-lg bg-amber-500 px-4 py-2.5 text-sm font-semibold text-black hover:bg-amber-400 disabled:opacity-50"
          >
            {loading ? 'प्रवेश हो रहा है…' : 'प्रवेश करें'}
          </button>
        </form>

        <p className="mt-6 text-center text-sm text-slate-400">
          खाता नहीं है?{' '}
          <Link href="/register" className="text-amber-400 hover:underline">
            पंजीकरण करें
          </Link>
        </p>
        <p className="mt-2 text-center text-xs text-slate-500">
          <Link href="/" className="hover:text-amber-400 hover:underline">
            बिना लॉगिन अतिथि के रूप में जारी रखें
          </Link>
        </p>
      </div>
    </main>
  );
}
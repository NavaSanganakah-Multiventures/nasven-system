'use client';

// Astrology NASA — Login page

import { useState, FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { loginAccount } from '@/lib/auth';
import { useAuth } from '@/components/AuthProvider';

export default function LoginPage() {
  const router = useRouter();
  const { refreshUser } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    const res = await loginAccount(email, password);
    setLoading(false);
    if (res.success) {
      refreshUser();
      router.push('/dashboard');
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
      </div>
    </main>
  );
}
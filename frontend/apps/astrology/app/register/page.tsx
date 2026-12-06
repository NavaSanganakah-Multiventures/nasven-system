'use client';

// Astrology NASA — Register page (API key ek baar dikhaya jata hai)

import { useState, FormEvent } from 'react';
import Link from 'next/link';
import { KeyRound, Copy, Check } from 'lucide-react';
import { registerAccount, saveApiKeyLocally } from '@/lib/auth';
import { useAuth } from '@/components/AuthProvider';

export default function RegisterPage() {
  const { refreshUser } = useAuth();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [apiKey, setApiKey] = useState('');
  const [copied, setCopied] = useState(false);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    const res = await registerAccount(name, email, password);
    setLoading(false);
    if (res.success && res.data) {
      setApiKey(res.data.apiKey);
      saveApiKeyLocally(res.data.apiKey);
      // Registration already stored a live session, but AuthProvider only
      // hydrates on mount / AUTH_EVENT — without this the navbar kept showing
      // "logged out" and /dashboard bounced back to /login.
      // Fire-and-forget: the card must appear instantly, and a click that
      // follows immediately is handled by the destination gate (which waits
      // for the in-flight check instead of treating it as a logout).
      void refreshUser();
    } else {
      setError(res.error?.message || 'पंजीकरण विफल रहा।');
    }
  };

  const copyKey = async () => {
    try {
      await navigator.clipboard.writeText(apiKey);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // clipboard unavailable
    }
  };

  const inputCls =
    'w-full rounded-lg border border-slate-700 bg-slate-900/60 px-3 py-2.5 text-sm text-slate-100 outline-none focus:border-amber-500';

  if (apiKey) {
    return (
      <main className="mx-auto max-w-md px-4 py-16">
        <div className="rounded-xl border border-emerald-500/30 bg-slate-900/40 p-8 text-center">
          <KeyRound className="mx-auto mb-4 h-10 w-10 text-emerald-400" />
          <h1 className="mb-2 text-2xl font-bold text-white">पंजीकरण सफल! 🎉</h1>
          <p className="mb-4 text-sm text-slate-400">
            आपकी API कुंजी बन गई है। यह <strong className="text-amber-300">केवल एक बार</strong> दिखाई जाती है —
            सुरक्षित रख लें। यह आपके डैशबोर्ड में भी उपलब्ध रहेगी।
          </p>
          <div className="mb-4 flex items-center gap-2 rounded-lg border border-slate-700 bg-slate-950/60 p-3">
            <code className="flex-1 truncate text-left font-mono text-xs text-emerald-300">{apiKey}</code>
            <button onClick={copyKey} className="text-slate-300 hover:text-amber-300">
              {copied ? <Check className="h-4 w-4 text-emerald-400" /> : <Copy className="h-4 w-4" />}
            </button>
          </div>
          <div className="flex gap-3">
            <a
              href="/dashboard"
              className="flex-1 rounded-lg bg-amber-500 px-4 py-2.5 text-center text-sm font-semibold text-black hover:bg-amber-400"
            >
              डैशबोर्ड जाएँ
            </a>
            <a
              href="/tools"
              className="flex-1 rounded-lg border border-slate-700 px-4 py-2.5 text-center text-sm text-slate-200 hover:border-amber-500"
            >
              उपकरण देखें
            </a>
          </div>
        </div>
      </main>
    );
  }

  return (
    <main className="mx-auto max-w-md px-4 py-16">
      <div className="rounded-xl border border-slate-800 bg-slate-900/40 p-8">
        <h1 className="mb-1 text-2xl font-bold text-white">पंजीकरण</h1>
        <p className="mb-6 text-sm text-slate-400">
          निःशुल्क योजना — 50 API गणनाएँ प्रति माह। बस 30 सेकंड।
        </p>

        {error && (
          <div className="mb-4 rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-2 text-sm text-red-300">
            {error}
          </div>
        )}

        <form onSubmit={submit} className="space-y-4">
          <label className="block">
            <span className="mb-1 block text-xs text-slate-400">नाम</span>
            <input className={inputCls} value={name} onChange={(e) => setName(e.target.value)} required />
          </label>
          <label className="block">
            <span className="mb-1 block text-xs text-slate-400">ईमेल</span>
            <input type="email" className={inputCls} value={email} onChange={(e) => setEmail(e.target.value)} required />
          </label>
          <label className="block">
            <span className="mb-1 block text-xs text-slate-400">पासवर्ड (कम से कम 8 अक्षर)</span>
            <input type="password" className={inputCls} value={password} onChange={(e) => setPassword(e.target.value)} required minLength={8} />
          </label>
          <button
            type="submit"
            disabled={loading}
            className="w-full rounded-lg bg-amber-500 px-4 py-2.5 text-sm font-semibold text-black hover:bg-amber-400 disabled:opacity-50"
          >
            {loading ? 'खाता बन रहा है…' : 'खाता बनाएँ'}
          </button>
        </form>

        <p className="mt-6 text-center text-sm text-slate-400">
          पहले से खाता है?{' '}
          <Link href="/login" className="text-amber-400 hover:underline">
            लॉगिन करें
          </Link>
        </p>
      </div>
    </main>
  );
}
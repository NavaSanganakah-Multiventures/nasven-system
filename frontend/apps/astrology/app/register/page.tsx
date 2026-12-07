'use client';

// Astrology NASA — Register page (email verification, then login for the API key)

import { useState, FormEvent } from 'react';
import Link from 'next/link';
import { MailCheck } from 'lucide-react';
import { registerAccount, resendVerification, verifyEmail } from '@/lib/auth';

type Step = 'form' | 'verify' | 'done';

export default function RegisterPage() {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [otp, setOtp] = useState('');
  const [step, setStep] = useState<Step>('form');
  const [devOtp, setDevOtp] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [loading, setLoading] = useState(false);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    const res = await registerAccount(name, email, password);
    setLoading(false);
    if (res.success && res.data) {
      setEmail(res.data.email);
      setDevOtp(res.data.devOtp || '');
      setStep('verify');
      setNotice('आपके ईमेल पर 6 अंकों का सत्यापन कोड भेजा गया है।');
    } else {
      setError(res.error?.message || 'पंजीकरण विफल रहा।');
    }
  };

  const confirm = async (e: FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    const res = await verifyEmail(email, otp);
    setLoading(false);
    if (res.success) {
      setStep('done');
    } else {
      setError(res.error?.message || 'सत्यापन विफल रहा।');
    }
  };

  const resend = async () => {
    setLoading(true);
    setError('');
    setNotice('');
    const res = await resendVerification(email);
    setLoading(false);
    if (res.success) {
      if (res.data?.devOtp) setDevOtp(res.data.devOtp);
      setNotice('यदि इस पते को सत्यापन चाहिए, तो नया कोड भेज दिया गया है।');
    } else {
      setError(res.error?.message || 'नया कोड नहीं भेजा जा सका।');
    }
  };

  const inputCls =
    'w-full rounded-lg border border-slate-700 bg-slate-900/60 px-3 py-2.5 text-sm text-slate-100 outline-none focus:border-amber-500';

  if (step === 'done') {
    return (
      <main className="mx-auto max-w-md px-4 py-16">
        <div className="rounded-xl border border-emerald-500/30 bg-slate-900/40 p-8 text-center">
          <MailCheck className="mx-auto mb-4 h-10 w-10 text-emerald-400" />
          <h1 className="mb-2 text-2xl font-bold text-white">ईमेल सत्यापित! 🎉</h1>
          <p className="mb-6 text-sm text-slate-400">
            खाता तैयार है। अब लॉगिन कीजिए — डैशबोर्ड पर आपकी API कुंजी उपलब्ध होगी।
          </p>
          <Link
            href="/login"
            className="inline-block w-full rounded-lg bg-amber-500 px-4 py-2.5 text-center text-sm font-semibold text-black hover:bg-amber-400"
          >
            लॉगिन करें
          </Link>
        </div>
      </main>
    );
  }

  if (step === 'verify') {
    return (
      <main className="mx-auto max-w-md px-4 py-16">
        <div className="rounded-xl border border-slate-800 bg-slate-900/40 p-8">
          <h1 className="mb-1 text-2xl font-bold text-white">ईमेल सत्यापित करें</h1>
          <p className="mb-4 text-sm text-slate-400">
            <strong className="text-slate-200">{email}</strong> पर भेजा गया 6 अंकों का कोड दर्ज कीजिए।
          </p>
          {devOtp && (
            <p className="mb-4 rounded-lg border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-xs text-amber-300">
              डेवलपमेंट कोड: <strong>{devOtp}</strong>
            </p>
          )}
          {notice && !error && <p className="mb-4 text-sm text-emerald-300">{notice}</p>}
          {error && (
            <div className="mb-4 rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-2 text-sm text-red-300">
              {error}
            </div>
          )}
          <form onSubmit={confirm} className="space-y-4">
            <label className="block">
              <span className="mb-1 block text-xs text-slate-400">सत्यापन कोड</span>
              <input
                className={`${inputCls} tracking-[0.2em]`}
                value={otp}
                onChange={(e) => setOtp(e.target.value.replace(/\D/g, ''))}
                inputMode="numeric"
                autoComplete="one-time-code"
                pattern="[0-9]{6}"
                maxLength={6}
                required
              />
            </label>
            <button
              type="submit"
              disabled={loading}
              className="w-full rounded-lg bg-amber-500 px-4 py-2.5 text-sm font-semibold text-black hover:bg-amber-400 disabled:opacity-50"
            >
              {loading ? 'सत्यापित हो रहा है…' : 'सत्यापित करें'}
            </button>
          </form>
          <button
            type="button"
            onClick={resend}
            disabled={loading}
            className="mt-4 w-full text-center text-sm text-amber-400 hover:underline disabled:opacity-50"
          >
            नया कोड भेजें
          </button>
        </div>
      </main>
    );
  }

  return (
    <main className="mx-auto max-w-md px-4 py-16">
      <div className="rounded-xl border border-slate-800 bg-slate-900/40 p-8">
        <h1 className="mb-1 text-2xl font-bold text-white">पंजीकरण</h1>
        <p className="mb-6 text-sm text-slate-400">
          निःशुल्क योजना — 50 API गणनाएँ प्रति माह। ईमेल सत्यापन के बाद लॉगिन मिलेगा।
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

'use client';

// Astrology NASA — Password recovery (email code → new password).
// Uses the central `/api/v1/auth/*` gateway; no second auth system.

import { useState, FormEvent } from 'react';
import Link from 'next/link';
import { requestPasswordReset, resetPassword } from '@/lib/auth';

export default function ForgotPasswordPage() {
  const [step, setStep] = useState<'request' | 'reset' | 'done'>('request');
  const [email, setEmail] = useState('');
  const [otp, setOtp] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [loading, setLoading] = useState(false);

  const inputCls =
    'w-full rounded-lg border border-slate-700 bg-slate-900/60 px-3 py-2.5 text-sm text-slate-100 outline-none focus:border-amber-500';

  const sendCode = async () => {
    setLoading(true);
    setError('');
    setNotice('');
    const res = await requestPasswordReset(email.trim());
    setLoading(false);
    if (res.success) {
      setStep('reset');
      setNotice(
        'यदि इस ईमेल से खाता मौजूद है, तो 6 अंकों का कोड भेज दिया गया है। ईमेल जाँचें (स्पैम फ़ोल्डर भी देखें)।'
      );
    } else {
      setError(res.error?.message || 'रीसेट कोड नहीं भेजा जा सका।');
    }
  };

  const request = async (e: FormEvent) => {
    e.preventDefault();
    await sendCode();
  };

  const reset = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    if (password.length < 8) {
      setError('नया पासवर्ड कम से कम 8 अक्षरों का होना चाहिए।');
      return;
    }
    if (password !== confirm) {
      setError('दोनों पासवर्ड एक जैसे नहीं हैं।');
      return;
    }
    setLoading(true);
    const res = await resetPassword(email.trim(), otp.trim(), password);
    setLoading(false);
    if (res.success) {
      setStep('done');
      setNotice('पासवर्ड बदल दिया गया है। सुरक्षा के लिए पुराने सभी सत्र बंद कर दिए गए हैं।');
    } else {
      setError(res.error?.message || 'पासवर्ड रीसेट नहीं हो सका।');
    }
  };

  return (
    <main className="mx-auto max-w-md px-4 py-16">
      <div className="rounded-xl border border-slate-800 bg-slate-900/40 p-8">
        <h1 className="mb-1 text-2xl font-bold text-white">पासवर्ड रीसेट करें</h1>
        <p className="mb-6 text-sm text-slate-400">
          {step === 'done'
            ? 'रीसेट पूरा हुआ।'
            : step === 'reset'
              ? 'ईमेल पर भेजा गया 6 अंकों का कोड और नया पासवर्ड दर्ज करें।'
              : 'अपने खाते का ईमेल दर्ज करें — हम सत्यापन कोड भेजेंगे।'}
        </p>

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

        {step === 'request' && (
          <form onSubmit={request} className="space-y-4">
            <label className="block">
              <span className="mb-1 block text-xs text-slate-400">ईमेल</span>
              <input
                type="email"
                className={inputCls}
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                autoComplete="username"
                required
              />
            </label>
            <button
              type="submit"
              disabled={loading}
              className="w-full rounded-lg bg-amber-500 px-4 py-2.5 text-sm font-semibold text-black hover:bg-amber-400 disabled:opacity-50"
            >
              {loading ? 'कोड भेजा जा रहा है…' : 'कोड भेजें'}
            </button>
          </form>
        )}

        {step === 'reset' && (
          <form onSubmit={reset} className="space-y-4">
            <label className="block">
              <span className="mb-1 block text-xs text-slate-400">ईमेल</span>
              <input
                type="email"
                className={inputCls}
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                autoComplete="username"
                required
              />
            </label>
            <label className="block">
              <span className="mb-1 block text-xs text-slate-400">6 अंकों का कोड</span>
              <input
                type="text"
                inputMode="numeric"
                autoComplete="one-time-code"
                pattern="[0-9]{6}"
                maxLength={6}
                className={`${inputCls} tracking-[0.4em]`}
                value={otp}
                onChange={(e) => setOtp(e.target.value.replace(/\D/g, ''))}
                required
              />
            </label>
            <label className="block">
              <span className="mb-1 block text-xs text-slate-400">नया पासवर्ड (कम से कम 8 अक्षर)</span>
              <input
                type="password"
                className={inputCls}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                autoComplete="new-password"
                required
                minLength={8}
              />
            </label>
            <label className="block">
              <span className="mb-1 block text-xs text-slate-400">नया पासवर्ड दोबारा</span>
              <input
                type="password"
                className={inputCls}
                value={confirm}
                onChange={(e) => setConfirm(e.target.value)}
                autoComplete="new-password"
                required
                minLength={8}
              />
            </label>
            <button
              type="submit"
              disabled={loading || otp.length !== 6}
              className="w-full rounded-lg bg-amber-500 px-4 py-2.5 text-sm font-semibold text-black hover:bg-amber-400 disabled:opacity-50"
            >
              {loading ? 'पासवर्ड बदला जा रहा है…' : 'पासवर्ड बदलें'}
            </button>
            <button
              type="button"
              onClick={() => void sendCode()}
              disabled={loading}
              className="w-full text-center text-xs text-amber-400 hover:underline disabled:opacity-50"
            >
              नया कोड भेजें
            </button>
          </form>
        )}

        {step === 'done' && (
          <div className="space-y-4">
            <Link
              href="/login"
              className="block w-full rounded-lg bg-amber-500 px-4 py-2.5 text-center text-sm font-semibold text-black hover:bg-amber-400"
            >
              नए पासवर्ड से लॉगिन करें
            </Link>
          </div>
        )}

        <p className="mt-6 text-center text-xs text-slate-400">
          <Link href="/login" className="text-amber-400 hover:underline">
            ← लॉगिन पर वापस
          </Link>
        </p>
      </div>
    </main>
  );
}

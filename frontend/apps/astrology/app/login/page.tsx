'use client';

// Astrology NASA — Login page (password + optional 2FA step)

import { useState, useEffect, FormEvent } from 'react';
import Link from 'next/link';
import { loginAccount, resendTwoFactorLogin, verifyTwoFactorLogin } from '@/lib/auth';

/** Only same-origin paths are accepted, so `?next=` cannot become an open redirect. */
function safeNext(raw: string | null): string {
  if (!raw || !raw.startsWith('/') || raw.startsWith('//')) return '/dashboard';
  // Never send a just-signed-in person back to the auth screens; that turns a
  // stale `next` value into an apparent login loop.
  if (raw === '/login' || raw.startsWith('/login?') || raw.startsWith('/login/')) return '/dashboard';
  if (raw === '/register' || raw.startsWith('/register?') || raw.startsWith('/register/')) {
    return '/dashboard';
  }
  return raw;
}

export default function LoginPage() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [nextPath, setNextPath] = useState('/dashboard');
  const [notice, setNotice] = useState('');

  // 2FA is a second step, not an error: the password check succeeds and the
  // central gateway returns a five-minute challenge instead of a session.
  const [step, setStep] = useState<'credentials' | 'two-factor'>('credentials');
  const [twoFactorToken, setTwoFactorToken] = useState('');
  const [otp, setOtp] = useState('');
  const [otpLoading, setOtpLoading] = useState(false);
  const [resendLoading, setResendLoading] = useState(false);

  // Read the query string on the client so the page stays statically renderable
  // and `useSearchParams` does not force a Suspense boundary.
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    setNextPath(safeNext(params.get('next')));
    const reason = params.get('reason');
    if (reason === 'session_expired') {
      setNotice('आपका सत्र समाप्त हो गया है। कृपया पुनः लॉगिन करें।');
    } else if (reason === 'login_required') {
      setNotice('इस पृष्ठ को देखने के लिए लॉगिन आवश्यक है।');
    } else if (reason === 'logged_out') {
      setNotice('आप सफलतापूर्वक लॉगआउट हो गए हैं।');
    }
  }, []);

  /**
   * The central gateway has already stored a live session. A full navigation
   * is deterministic: it does not wait for an RSC round-trip and it cannot be
   * swallowed by a router that is mid-transition — which is why the button
   * used to look dead for several seconds. The destination page hydrates the
   * session from storage and holds its own gate until the check settles.
   */
  const finishLogin = () => {
    window.location.replace(nextPath);
  };

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    const res = await loginAccount(email, password);
    setLoading(false);
    if (res.success && res.data?.requiresTwoFactor) {
      setTwoFactorToken(res.data.twoFactorToken || '');
      setNotice('इस खाते पर दो-चरणीय सुरक्षा चालू है। ईमेल पर भेजा गया 6 अंकों का कोड दर्ज करें।');
      setStep('two-factor');
      return;
    }
    if (res.success) {
      finishLogin();
    } else {
      setError(res.error?.message || 'लॉगिन विफल रहा।');
    }
  };

  const verifyOtp = async (e: FormEvent) => {
    e.preventDefault();
    setOtpLoading(true);
    setError('');
    const res = await verifyTwoFactorLogin(twoFactorToken, otp.trim());
    setOtpLoading(false);
    if (res.success) {
      await finishLogin();
    } else {
      setError(res.error?.message || 'कोड सत्यापित नहीं हो सका।');
    }
  };

  const resend = async () => {
    setResendLoading(true);
    setError('');
    const res = await resendTwoFactorLogin(twoFactorToken);
    setResendLoading(false);
    if (res.success) {
      setNotice('नया कोड आपके ईमेल पर भेज दिया गया है।');
    } else {
      setError(res.error?.message || 'नया कोड नहीं भेजा जा सका।');
    }
  };

  const inputCls =
    'w-full rounded-lg border border-slate-700 bg-slate-900/60 px-3 py-2.5 text-sm text-slate-100 outline-none focus:border-amber-500';

  return (
    <main className="mx-auto max-w-md px-4 py-16">
      <div className="rounded-xl border border-slate-800 bg-slate-900/40 p-8">
        <h1 className="mb-1 text-2xl font-bold text-white">
          {step === 'two-factor' ? 'दो-चरणीय सत्यापन' : 'लॉगिन'}
        </h1>
        <p className="mb-6 text-sm text-slate-400">
          {step === 'two-factor'
            ? 'ईमेल पर भेजा गया कोड दर्ज करें।'
            : 'अपने NASVEN Jyotish खाते में प्रवेश करें।'}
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

        {step === 'credentials' ? (
          <>
            <form onSubmit={submit} className="space-y-4">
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
                <span className="mb-1 block text-xs text-slate-400">पासवर्ड</span>
                <input
                  type="password"
                  className={inputCls}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  autoComplete="current-password"
                  required
                />
              </label>
              <button
                type="submit"
                disabled={loading}
                className="w-full rounded-lg bg-amber-500 px-4 py-2.5 text-sm font-semibold text-black hover:bg-amber-400 disabled:opacity-50"
              >
                {loading ? 'प्रवेश हो रहा है…' : 'प्रवेश करें'}
              </button>
            </form>

            <p className="mt-4 text-center text-xs">
              <Link
                href="/forgot-password"
                className="text-slate-400 hover:text-amber-400 hover:underline"
              >
                पासवर्ड भूल गए?
              </Link>
            </p>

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
          </>
        ) : (
          <>
            <form onSubmit={verifyOtp} className="space-y-4">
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
              <button
                type="submit"
                disabled={otpLoading || otp.length !== 6}
                className="w-full rounded-lg bg-amber-500 px-4 py-2.5 text-sm font-semibold text-black hover:bg-amber-400 disabled:opacity-50"
              >
                {otpLoading ? 'सत्यापन हो रहा है…' : 'सत्यापित करें'}
              </button>
            </form>

            <div className="mt-4 flex items-center justify-between text-xs">
              <button
                type="button"
                onClick={() => {
                  setStep('credentials');
                  setOtp('');
                  setError('');
                  setNotice('');
                }}
                className="text-slate-400 hover:text-amber-400"
              >
                ← ईमेल/पासवर्ड पर वापस
              </button>
              <button
                type="button"
                onClick={resend}
                disabled={resendLoading}
                className="text-amber-400 hover:underline disabled:opacity-50"
              >
                {resendLoading ? 'भेजा जा रहा है…' : 'नया कोड भेजें'}
              </button>
            </div>
          </>
        )}
      </div>
    </main>
  );
}

'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { ArrowRight, Eye, EyeOff, KeyRound, Loader2, ShieldCheck, Sparkles } from 'lucide-react';
import { BrandMark } from '@/components/brand-mark';
import { LoginBrandPanel } from '@/components/login/login-brand-panel';
import { useAuth } from '@/lib/auth-context';

export default function LoginPage() {
  const router = useRouter();
  const { status, login, verifyTwoFactor } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [step, setStep] = useState<'credentials' | 'two-factor'>('credentials');
  const [twoFactorToken, setTwoFactorToken] = useState('');
  const [code, setCode] = useState('');
  const [devOtp, setDevOtp] = useState<string | undefined>(undefined);

  useEffect(() => {
    if (status === 'authenticated') router.replace('/');
  }, [status, router]);

  async function handleCredentials(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const outcome = await login(email.trim(), password);
      if (outcome.requiresTwoFactor && outcome.twoFactorToken) {
        setTwoFactorToken(outcome.twoFactorToken);
        setDevOtp(outcome.devOtp);
        setStep('two-factor');
        setCode('');
        return;
      }
      router.replace('/');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Sign in failed. Please try again.');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleTwoFactor(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      await verifyTwoFactor(twoFactorToken, code.trim());
      router.replace('/');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Verification failed. Please try again.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="grid min-h-screen lg:grid-cols-[1.08fr_0.92fr]">
      <LoginBrandPanel />

      <section className="relative flex items-center justify-center px-6 py-10 sm:px-10 lg:px-14">
        <div className="w-full max-w-md animate-rise">
          <div className="mb-8 lg:hidden">
            <div className="flex items-center gap-3">
              <BrandMark size={38} />
              <div>
                <p className="text-[9px] font-semibold uppercase tracking-[0.3em] text-brass-400/85">Nasven</p>
                <p className="text-lg font-semibold text-slate-50">Books</p>
              </div>
            </div>
          </div>

          <div className="mb-7">
            <p className="text-[10px] font-semibold uppercase tracking-[0.26em] text-brass-400/75">
              {step === 'credentials' ? 'Secure access' : 'Two-factor verification'}
            </p>
            <h2 className="mt-3 font-display text-3xl tracking-tight text-slate-50">
              {step === 'credentials' ? 'Enter the ledger.' : 'Confirm it is you.'}
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-slate-500">
              {step === 'credentials'
                ? 'Use your universal NASVEN credentials. Access is limited to your active organization.'
                : 'Enter the one-time code sent to your registered email or authenticator application.'}
            </p>
          </div>

          {error ? (
            <div
              className="mb-5 rounded-lg border border-danger/25 bg-danger/[0.07] px-3.5 py-3 text-xs leading-relaxed text-danger"
              role="alert"
            >
              {error}
            </div>
          ) : null}

          {step === 'credentials' ? (
            <form onSubmit={handleCredentials} className="space-y-4">
              <div>
                <label htmlFor="email" className="mb-1.5 block text-[11px] font-medium uppercase tracking-[0.14em] text-slate-500">
                  Email address
                </label>
                <input
                  id="email"
                  type="email"
                  autoComplete="email"
                  required
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  placeholder="you@organization.com"
                  className="h-11 w-full rounded-lg border border-white/10 bg-ink-950/60 px-3.5 text-sm text-slate-100 placeholder:text-slate-600 transition-colors focus:border-brass-400/50 focus:outline-none focus:ring-2 focus:ring-brass-400/10"
                />
              </div>

              <div>
                <label htmlFor="password" className="mb-1.5 block text-[11px] font-medium uppercase tracking-[0.14em] text-slate-500">
                  Password
                </label>
                <div className="relative">
                  <input
                    id="password"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="current-password"
                    required
                    value={password}
                    onChange={(event) => setPassword(event.target.value)}
                    placeholder="Your secure password"
                    className="h-11 w-full rounded-lg border border-white/10 bg-ink-950/60 px-3.5 pr-11 text-sm text-slate-100 placeholder:text-slate-600 transition-colors focus:border-brass-400/50 focus:outline-none focus:ring-2 focus:ring-brass-400/10"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((value) => !value)}
                    className="absolute right-1 top-1/2 -translate-y-1/2 rounded-md p-2 text-slate-500 transition-colors hover:bg-white/5 hover:text-slate-200"
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="mt-2 inline-flex h-11 w-full items-center justify-center gap-2 rounded-lg border border-brass-400/40 bg-brass-400 text-sm font-semibold text-ink-950 shadow-[0_16px_36px_-18px_rgba(226,182,100,0.75)] transition-colors hover:bg-brass-300 disabled:pointer-events-none disabled:opacity-60"
              >
                {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : <KeyRound className="h-4 w-4" />}
                {submitting ? 'Verifying access…' : 'Sign in to Books'}
                {!submitting ? <ArrowRight className="h-4 w-4" /> : null}
              </button>
            </form>
          ) : (
            <form onSubmit={handleTwoFactor} className="space-y-4">
              <div>
                <label htmlFor="code" className="mb-1.5 block text-[11px] font-medium uppercase tracking-[0.14em] text-slate-500">
                  One-time code
                </label>
                <input
                  id="code"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  required
                  maxLength={6}
                  value={code}
                  onChange={(event) => setCode(event.target.value.replace(/\D/g, '').slice(0, 6))}
                  placeholder="000000"
                  className="tabular h-12 w-full rounded-lg border border-white/10 bg-ink-950/60 px-3.5 text-center text-xl tracking-[0.5em] text-slate-100 placeholder:text-slate-700 transition-colors focus:border-brass-400/50 focus:outline-none focus:ring-2 focus:ring-brass-400/10"
                />
              </div>
              {devOtp ? (
                <p className="rounded-lg border border-brass-400/15 bg-brass-400/[0.05] px-3 py-2 text-[11px] text-brass-300/80">
                  Development OTP: <span className="tabular font-semibold">{devOtp}</span>
                </p>
              ) : null}
              <button
                type="submit"
                disabled={submitting || code.length < 4}
                className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-lg border border-brass-400/40 bg-brass-400 text-sm font-semibold text-ink-950 transition-colors hover:bg-brass-300 disabled:pointer-events-none disabled:opacity-60"
              >
                {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : <ShieldCheck className="h-4 w-4" />}
                {submitting ? 'Verifying…' : 'Verify and enter'}
              </button>
              <button
                type="button"
                onClick={() => {
                  setStep('credentials');
                  setError(null);
                  setCode('');
                }}
                className="w-full text-center text-xs text-slate-500 transition-colors hover:text-slate-300"
              >
                Use a different account
              </button>
            </form>
          )}

          <div className="mt-6 flex items-center gap-2 text-[10px] leading-relaxed text-slate-600">
            <Sparkles className="h-3.5 w-3.5 shrink-0 text-brass-400/60" />
            Tokens are stored only on this device and refreshed against the NASVEN Core API.
          </div>
        </div>
      </section>
    </div>
  );
}

'use client';

import { Suspense, useEffect, useState, useSyncExternalStore } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  KeyRound,
  LogIn,
  ShieldCheck,
} from 'lucide-react';
import { AuthShell } from '../../components/auth-shell';
import { FormField, hasAutofill } from '../../components/form-field';
import { ApiError, getJson, postJson } from '../../lib/api';
import { safeRedirectUri, safeReturnTo } from '../../lib/redirect-policy';
import { clearReturnTo, readReturnTo, withReturnTo } from '../../lib/return-to';

/**
 * The single login screen for every NASVEN platform.
 *
 * Two query values are checked before anything else happens, because both decide
 * where a freshly authenticated person ends up: redirect_uri and return_to must
 * point at our own hosts (lib/redirect-policy).
 *
 * The API sets the session cookie on .nasven.com, so a 200 here signs the user in
 * across every subdomain. When an OAuth client started the flow, `return_to` is
 * the exact /oauth/authorize URL: after login the browser goes back there, the
 * API mints a single-use code, and the client receives it at its registered
 * redirect URI. See backend/docs/oauth.md.
 */

type Status = 'idle' | 'working' | 'signed-in' | 'two-factor';

type LoginResponse = {
  data?: { requiresTwoFactor?: boolean; twoFactorToken?: string };
};

const subscribeReturnTo = () => () => {};

function LoginForm() {
  const params = useSearchParams();

  const clientId = params.get('client_id');
  const redirectUri = safeRedirectUri(params.get('redirect_uri'));
  const forceLogin = params.get('prompt') === 'login';

  const paramReturnTo = safeReturnTo(params.get('return_to'));
  const returnTo = useSyncExternalStore(
    subscribeReturnTo,
    () => paramReturnTo ?? readReturnTo(null),
    () => paramReturnTo,
  );
  useEffect(() => {
    if (paramReturnTo) readReturnTo(paramReturnTo);
  }, [paramReturnTo]);

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [status, setStatus] = useState<Status>('idle');
  const [error, setError] = useState<string | null>(null);
  const [twoFactorToken, setTwoFactorToken] = useState('');
  const [otp, setOtp] = useState('');
  const [otpBusy, setOtpBusy] = useState(false);
  const [otpError, setOtpError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(() => {
    switch (params.get('reason')) {
      case 'session_expired':
        return 'आपका सत्र समाप्त हो गया है। कृपया पुनः लॉगिन करें।';
      case 'login_required':
        return 'इस पृष्ठ को देखने के लिए लॉगिन आवश्यक है।';
      case 'logged_out':
        return 'आप सफलतापूर्वक लॉगआउट हो गए हैं।';
      default:
        return null;
    }
  });

  // Already signed in (valid SSO cookie)? Skip the form entirely: return
  // straight to the app that handed off here, or show the signed-in screen.
  useEffect(() => {
    if (forceLogin) return;
    let active = true;
    getJson('/api/v1/auth/me')
      .then(() => {
        if (!active) return;
        if (returnTo) {
          clearReturnTo();
          window.location.assign(returnTo);
          return;
        }
        setStatus('signed-in');
      })
      .catch(() => {
        // No valid session — the form is the right surface.
      });
    return () => {
      active = false;
    };
  }, [returnTo, forceLogin]);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (hasAutofill(event.currentTarget)) {
      setError('पासवर्ड को छोड़कर बाकी जानकारी अपने हाथ से भरें।');
      return;
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email.trim())) {
      setError('ईमेल का रूप सही नहीं है।');
      return;
    }

    setError(null);
    setStatus('working');

    try {
      const body = await postJson<LoginResponse>('/api/v1/auth/login', {
        email,
        password,
      });

      if (body.data?.requiresTwoFactor) {
        setTwoFactorToken(body.data.twoFactorToken ?? '');
        setOtp('');
        setOtpError(null);
        setStatus('two-factor');
        return;
      }

      const verified = await completeSignIn();
      if (!verified) {
        setStatus('idle');
        setError(
          'लॉगिन सफल हुआ, पर सत्र कुकी सेट नहीं हो पाई। ब्राउज़र में कुकी चालू करके दोबारा कोशिश कीजिए।',
        );
      }
    } catch (cause) {
      setStatus('idle');
      setError(
        cause instanceof ApiError
          ? cause.message
          : 'कुछ गड़बड़ हो गई। दोबारा कोशिश कीजिए।',
      );
    }
  }

  async function verifyOtp(event: React.FormEvent) {
    event.preventDefault();
    if (hasAutofill(event.currentTarget)) {
      setOtpError('पासवर्ड को छोड़कर बाकी जानकारी अपने हाथ से भरें।');
      return;
    }
    if (!/^\d{6}$/.test(otp.trim())) {
      setOtpError('6 अंकों का कोड दर्ज करें।');
      return;
    }
    setOtpError(null);
    setOtpBusy(true);
    try {
      await postJson('/api/v1/auth/2fa/verify', {
        twoFactorToken,
        code: otp.trim(),
      });
      const verified = await completeSignIn();
      if (!verified) {
        setOtpError(
          'कोड सही था, पर सत्र कुकी सेट नहीं हो पाई। ब्राउज़र में कुकी चालू करके दोबारा लॉगिन कीजिए।',
        );
      }
    } catch (cause) {
      setOtpError(
        cause instanceof ApiError && cause.status === 429
          ? cause.message
          : 'कोड गलत या समय-समाप्त है। नया कोड माँगें।',
      );
    } finally {
      setOtpBusy(false);
    }
  }

  async function resendOtp() {
    setOtpError(null);
    setNotice(null);
    try {
      await postJson('/api/v1/auth/2fa/resend', { twoFactorToken });
      setNotice('नया कोड आपके ईमेल पर भेज दिया गया है।');
    } catch (cause) {
      setOtpError(
        cause instanceof ApiError
          ? cause.message
          : 'नया कोड नहीं भेजा जा सका। दोबारा कोशिश कीजिए।',
      );
    }
  }

  async function completeSignIn(): Promise<boolean> {
    try {
      await getJson('/api/v1/auth/me');
    } catch (cause) {
      const status = cause instanceof ApiError ? cause.status : 0;
      if (status === 401 || status === 403) return false;
    }
    if (returnTo) {
      clearReturnTo();
      window.location.assign(returnTo);
      return true;
    }
    setStatus('signed-in');
    return true;
  }

  if (status === 'two-factor') {
    return (
      <AuthShell
        eyebrow="NASVEN Account"
        stepBadge="दो-चरणीय सुरक्षा (2FA)"
        title="सत्यापन कोड दर्ज करें"
        intro="इस खाते पर दो-चरणीय सुरक्षा चालू है। आपके पंजीकृत ईमेल पर 6 अंकों का कोड भेजा गया है।"
      >
        {notice ? (
          <div className="mb-4 flex items-center gap-2 rounded-xl border border-signal-500/35 bg-signal-500/10 px-3.5 py-2.5 text-xs text-signal-300">
            <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{notice}</span>
          </div>
        ) : null}

        <form onSubmit={verifyOtp} noValidate>
          <FormField
            label="6 अंकों का कोड"
            value={otp}
            onChange={setOtp}
            autoComplete="off"
            inputMode="numeric"
            maxLength={6}
            placeholder="000000"
            error={otpError ?? undefined}
            disabled={otpBusy}
          />

          <button
            type="submit"
            disabled={otpBusy || otp.trim().length !== 6}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-saffron-400 to-saffron-500 px-4 py-3 text-sm font-bold text-ink-950 shadow-lg shadow-saffron-500/20 transition hover:from-saffron-300 hover:to-saffron-400 disabled:opacity-50"
          >
            <KeyRound className="h-4 w-4" aria-hidden="true" />
            <span>{otpBusy ? 'सत्यापित हो रहा है…' : 'कोड सत्यापित करें'}</span>
          </button>
        </form>

        <div className="mt-5 flex flex-wrap items-center justify-between gap-2 border-t border-ink-700/70 pt-4 text-xs text-mist-400">
          <button
            type="button"
            onClick={resendOtp}
            className="font-medium text-saffron-300 underline underline-offset-4 hover:text-saffron-200"
          >
            नया कोड भेजें
          </button>
          <button
            type="button"
            onClick={() => {
              setStatus('idle');
              setTwoFactorToken('');
              setOtp('');
              setOtpError(null);
              setNotice(null);
            }}
            className="underline underline-offset-4 hover:text-mist-100"
          >
            दूसरे खाते से लॉगिन करें
          </button>
        </div>
      </AuthShell>
    );
  }

  if (status === 'signed-in') {
    return (
      <AuthShell
        eyebrow="NASVEN Account"
        stepBadge="सत्र सक्रिय"
        title="आप लॉगिन हो चुके हैं"
        intro="आपकी केंद्रीय OpenID पहचान सक्रिय है। सभी जुड़े हुए NASVEN ऐप्स पर आपका सत्र मान्य रहेगा।"
      >
        <div className="rounded-xl border border-signal-500/35 bg-signal-500/10 p-4 text-sm text-signal-300 flex items-center gap-3">
          <CheckCircle2 className="h-5 w-5 shrink-0 text-signal-400" aria-hidden="true" />
          <span>आपका OpenID Connect सत्र सुरक्षित रूप से स्थापित है।</span>
        </div>

        <div className="mt-5 flex flex-wrap gap-3">
          {returnTo ? (
            <a
              href={returnTo}
              className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-saffron-400 to-saffron-500 px-5 py-2.5 text-sm font-bold text-ink-950 shadow-lg shadow-saffron-500/20"
            >
              <span>ऐप पर वापस जाइए</span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </a>
          ) : (
            <Link
              href="/"
              className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-saffron-400 to-saffron-500 px-5 py-2.5 text-sm font-bold text-ink-950 shadow-lg shadow-saffron-500/20"
            >
              <span>अकाउंट डैशबोर्ड देखें</span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          )}
        </div>
      </AuthShell>
    );
  }

  return (
    <AuthShell
      eyebrow="NASVEN Account"
      stepBadge="OIDC साइन-इन"
      title="लॉगिन कीजिए"
      intro="एक बार यहाँ लॉगिन कीजिए — ज्योतिष, यज्ञ आश्रम और सभी NASVEN सेवाओं पर सहज प्रवेश पाइए।"
      footer={
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs sm:text-sm">
          <span>
            खाता नहीं है?{' '}
            <a
              href={withReturnTo('/register', returnTo)}
              className="font-semibold text-saffron-300 underline underline-offset-4 hover:text-saffron-200"
            >
              नया खाता बनाइए
            </a>
          </span>
          <a
            href={withReturnTo('/forgot-password', returnTo)}
            className="text-signal-400 underline underline-offset-4 hover:text-signal-300"
          >
            पासवर्ड भूल गए?
          </a>
        </div>
      }
    >
      {clientId ? (
        <div className="mb-4 flex items-start gap-2.5 rounded-xl border border-ink-700 bg-ink-950/75 px-3.5 py-2.5 text-xs text-mist-300">
          <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-signal-400" aria-hidden="true" />
          <div>
            <span>
              अनुरोध <span className="font-mono font-semibold text-saffron-300">{clientId}</span> से
              आया है। सत्यापन के बाद आपको वहीं वापस भेजा जाएगा।
            </span>
            {redirectUri ? null : (
              <span className="mt-1 block text-alert-400">
                वापसी का पता मान्य नहीं था, सुरक्षा हेतु अनदेखा किया गया।
              </span>
            )}
          </div>
        </div>
      ) : null}

      {notice ? (
        <div className="mb-4 flex items-center gap-2 rounded-xl border border-signal-500/35 bg-signal-500/10 px-3.5 py-2.5 text-xs text-signal-300">
          <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{notice}</span>
        </div>
      ) : null}

      <form onSubmit={submit} noValidate>
        <p className="mb-4 text-xs leading-relaxed text-mist-300">
          पासवर्ड के अलावा सभी जानकारी खुद टाइप करें। ब्राउज़र से अपने आप भरी गई जानकारी स्वीकार नहीं होगी।
        </p>
        <FormField
          label="ईमेल पता"
          type="email"
          value={email}
          onChange={setEmail}
          autoComplete="off"
          inputMode="email"
          placeholder="name@example.com"
          disabled={status === 'working'}
        />

        <FormField
          label="पासवर्ड"
          type="password"
          value={password}
          onChange={setPassword}
          autoComplete="current-password"
          placeholder="अपना पासवर्ड डालें"
          disabled={status === 'working'}
        />

        {error ? (
          <div
            role="alert"
            className="mb-4 flex items-start gap-2 rounded-xl border border-alert-400/40 bg-alert-400/10 px-3.5 py-2.5 text-xs leading-relaxed text-alert-400"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{error}</span>
          </div>
        ) : null}

        <button
          type="submit"
          disabled={status === 'working' || !email || !password}
          className="flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-saffron-400 to-saffron-500 px-4 py-3 text-sm font-bold text-ink-950 shadow-lg shadow-saffron-500/20 transition hover:from-saffron-300 hover:to-saffron-400 disabled:opacity-50"
        >
          <LogIn className="h-4 w-4" aria-hidden="true" />
          <span>{status === 'working' ? 'सत्यापन हो रहा है…' : 'लॉगिन करें'}</span>
        </button>
      </form>
    </AuthShell>
  );
}

export default function LoginPage() {
  return (
    <Suspense fallback={null}>
      <LoginForm />
    </Suspense>
  );
}

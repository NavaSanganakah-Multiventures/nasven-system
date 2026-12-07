'use client';

import { Suspense, useEffect, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { AuthShell } from '../../components/auth-shell';
import { FormField } from '../../components/form-field';
import { ApiError, getJson, postJson } from '../../lib/api';
import { safeRedirectUri, safeReturnTo } from '../../lib/redirect-policy';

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

/** What AuthService.login returns. When 2FA is on, it returns 200 with a
 *  challenge instead of a session — TwoFactorService.generateChallenge — so a
 *  successful POST is not the same thing as being signed in. */
type LoginResponse = {
  data?: { requiresTwoFactor?: boolean; twoFactorToken?: string };
};

function LoginForm() {
  const params = useSearchParams();

  const clientId = params.get('client_id');
  const redirectUri = safeRedirectUri(params.get('redirect_uri'));
  const returnTo = safeReturnTo(params.get('return_to'));

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [status, setStatus] = useState<Status>('idle');
  const [error, setError] = useState<string | null>(null);
  // The password step is only half a login when 2FA is on: the gateway answers
  // with a five-minute challenge, so the OTP step must exist here too.
  const [twoFactorToken, setTwoFactorToken] = useState('');
  const [otp, setOtp] = useState('');
  const [otpBusy, setOtpBusy] = useState(false);
  const [otpError, setOtpError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(() => {
    // Apps hand off to this form with ?reason=… (session expired, login
    // required, logged out): say why the person is looking at it again.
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
  // A failed probe just falls through to the form below.
  useEffect(() => {
    let active = true;
    getJson('/api/v1/auth/me')
      .then(() => {
        if (!active) return;
        if (returnTo) {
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
  }, [returnTo]);

  async function submit(event: React.FormEvent) {
    event.preventDefault();

    // noValidate is deliberate (it stops the browser's own bubbles), so the check
    // it would have done has to happen here instead.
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

      // 2FA is a 200 with a challenge, not an error. Treating it as success
      // would tell someone they are signed in when they are not.
      if (body.data?.requiresTwoFactor) {
        setTwoFactorToken(body.data.twoFactorToken ?? '');
        setOtp('');
        setOtpError(null);
        setStatus('two-factor');
        return;
      }

      completeSignIn();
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
      completeSignIn();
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

  /**
   * When the page was opened by /oauth/authorize, `return_to` is that exact
   * authorize URL. Returning to it lets the API mint the one-time code and send
   * the browser on to the client — with state, scope and PKCE intact.
   */
  function completeSignIn() {
    if (returnTo) {
      window.location.assign(returnTo);
      return;
    }
    setStatus('signed-in');
  }

  if (status === 'two-factor') {
    return (
      <AuthShell
        eyebrow="NASVEN Account"
        title="दो-चरणीय सत्यापन"
        intro="इस खाते पर दो-चरणीय सुरक्षा चालू है। आपके ईमेल पर 6 अंकों का कोड भेजा गया है।"
      >
        {notice ? (
          <p className="mb-4 rounded-lg border border-signal-500/30 bg-signal-500/10 px-3 py-2 text-xs text-signal-300">
            {notice}
          </p>
        ) : null}

        <form onSubmit={verifyOtp} noValidate>
          <FormField
            label="6 अंकों का कोड"
            value={otp}
            onChange={setOtp}
            autoComplete="one-time-code"
            error={otpError ?? undefined}
            disabled={otpBusy}
          />

          <button
            type="submit"
            disabled={otpBusy || otp.trim().length !== 6}
            className="w-full rounded-lg bg-signal-500 px-4 py-2.5 text-sm font-semibold text-ink-950 disabled:opacity-50"
          >
            {otpBusy ? 'सत्यापित हो रहा है…' : 'कोड सत्यापित करें'}
          </button>
        </form>

        <div className="mt-4 flex items-center justify-between text-xs text-mist-400">
          <button type="button" onClick={resendOtp} className="text-signal-400 underline">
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
            className="underline"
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
        title="लॉगिन हो गया"
        intro="आपकी पहचान बन गई है।"
      >
        <p className="text-sm leading-relaxed text-mist-400">
          आपकी पहचान बन गई है। बाक़ी NASVEN ऐप्स पर आप पहले से लॉगिन मिलेंगे।
        </p>

        {returnTo ? (
          <a
            href={returnTo}
            className="mt-5 inline-block rounded-lg bg-signal-500 px-4 py-2.5 text-sm font-medium text-ink-950"
          >
            वापस जाइए
          </a>
        ) : null}
      </AuthShell>
    );
  }

  return (
    <AuthShell
      eyebrow="NASVEN Account"
      title="लॉगिन कीजिए"
      intro="एक बार यहाँ लॉगिन कीजिए — ज्योतिष, यज्ञ आश्रम और वैदिक OS, हर जगह अपने आप लॉगिन रहिएगा।"
      footer={
        <>
          खाता नहीं है?{' '}
          <a href="/register" className="text-signal-400 underline">
            नया खाता बनाइए
          </a>
          {' · '}
          <a href="/forgot-password" className="text-signal-400 underline">
            पासवर्ड भूल गए?
          </a>
        </>
      }
    >
      {clientId ? (
        <p className="mb-4 rounded-lg border border-ink-700 bg-ink-950/60 px-3 py-2 text-xs text-mist-400">
          अनुरोध <span className="font-mono">{clientId}</span> से आया है। लॉगिन के
          बाद आपको इसी ऐप पर वापस भेजा जाएगा।
          {redirectUri ? null : (
            <span className="block text-alert-400">वापसी का पता मान्य नहीं था, अनदेखा किया गया।</span>
          )}
        </p>
      ) : null}

      {notice ? (
        <p className="mb-4 rounded-lg border border-signal-500/30 bg-signal-500/10 px-3 py-2 text-xs text-signal-300">
          {notice}
        </p>
      ) : null}

      <form onSubmit={submit} noValidate>
        <FormField
          label="ईमेल"
          type="email"
          value={email}
          onChange={setEmail}
          autoComplete="username"
          disabled={status === 'working'}
        />

        <FormField
          label="पासवर्ड"
          type="password"
          value={password}
          onChange={setPassword}
          autoComplete="current-password"
          disabled={status === 'working'}
        />

        {error ? (
          <p role="alert" className="mb-4 text-sm leading-relaxed text-alert-400">
            {error}
          </p>
        ) : null}

        <button
          type="submit"
          disabled={status === 'working' || !email || !password}
          className="w-full rounded-lg bg-signal-500 px-4 py-2.5 text-sm font-semibold text-ink-950 disabled:opacity-50"
        >
          {status === 'working' ? 'जाँच रहे हैं…' : 'लॉगिन'}
        </button>
      </form>
    </AuthShell>
  );
}

export default function LoginPage() {
  // useSearchParams needs a Suspense boundary in the app router, or the whole
  // route is forced dynamic at build time and the Worker build fails.
  return (
    <Suspense fallback={null}>
      <LoginForm />
    </Suspense>
  );
}

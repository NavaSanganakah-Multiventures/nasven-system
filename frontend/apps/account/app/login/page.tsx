'use client';

import { Suspense, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { AuthShell } from '../../components/auth-shell';
import { FormField } from '../../components/form-field';
import { ApiError, postJson } from '../../lib/api';
import { safeRedirectUri, safeReturnTo } from '../../lib/redirect-policy';

/**
 * The single login screen for every NASVEN platform.
 *
 * Two query values are checked before anything else happens, because both decide
 * where a freshly authenticated person ends up: redirect_uri and return_to must
 * point at our own hosts (lib/redirect-policy).
 *
 * The API sets the session cookie on .nasven.com, so a 200 here signs the user in
 * across every subdomain. The authorization code a client needs comes from
 * /oauth/authorize (PR-G); until then this page says so instead of pretending.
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
        setStatus('two-factor');
        return;
      }

      setStatus('signed-in');
    } catch (cause) {
      setStatus('idle');
      setError(
        cause instanceof ApiError
          ? cause.message
          : 'कुछ गड़बड़ हो गई। दोबारा कोशिश कीजिए।',
      );
    }
  }

  if (status === 'two-factor') {
    return (
      <AuthShell
        eyebrow="NASVEN Account"
        title="दो-चरणीय सत्यापन"
        intro="इस खाते पर दो-चरणीय सुरक्षा चालू है। आपके ईमेल पर एक कोड भेजा गया है।"
      >
        <p className="text-sm leading-relaxed text-mist-400">
          कोड डालने का पन्ना अगले चरण में जुड़ रहा है। तब तक कृपया दोबारा लॉगिन
          न कीजिए — कोड 5 मिनट तक चलेगा।
        </p>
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
          अगला चरण — अनुमति और वापसी — अभी जुड़ रहा है। तब तक बाक़ी NASVEN ऐप्स पर
          आप पहले से लॉगिन मिलेंगे।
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
      intro="एक बार यहाँ लॉगिन कीजिए — Books, CRM, LMS, ज्योतिष और Portal, हर जगह अपने आप लॉगिन रहिएगा।"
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
          बाद वापस भेजने की पुष्टि अगले चरण में जुड़ेगी।
          {redirectUri ? null : (
            <span className="block text-alert-400">वापसी का पता मान्य नहीं था, अनदेखा किया गया।</span>
          )}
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

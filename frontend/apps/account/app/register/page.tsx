'use client';

import { Suspense, useEffect, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { AuthShell } from '../../components/auth-shell';
import { FormField } from '../../components/form-field';
import { ApiError, postJson } from '../../lib/api';
import { safeReturnTo } from '../../lib/redirect-policy';
import { readReturnTo, withReturnTo } from '../../lib/return-to';
import {
  compact,
  validateEmail,
  validateFullName,
  validateOtp,
  validatePassword,
  type FieldErrors,
} from '../../lib/validation';

/**
 * Registration in two steps.
 *
 * The API takes { email, password, fullName } and answers 201 with
 * `requiresEmailVerification: true` — but no session, because the address is
 * still unproven. The emailed six-digit code is confirmed here, and only then
 * does the person go to /login. Registration used to sign someone in with an
 * unverified address, which let anyone squat an address they did not own.
 *
 * It also accepts orgName, which decides whether the person becomes OWNER of a
 * new organisation or a STUDENT — so the field is optional and says so.
 */

interface RegistrationResponse {
  success: boolean;
  data?: {
    user?: { email?: string };
    requiresEmailVerification?: boolean;
    expiresIn?: string;
    devOtp?: string;
  };
}

interface VerificationResponse {
  success: boolean;
  data?: { verified?: boolean };
}

function RegisterForm() {
  const params = useSearchParams();
  // Same hydration rule as /login: query seeds state, storage is read in an
  // effect so the server-rendered links and the first client render agree.
  const paramReturnTo = safeReturnTo(params.get('return_to'));
  const [returnTo, setReturnTo] = useState<string | null>(paramReturnTo);
  useEffect(() => {
    setReturnTo(readReturnTo(paramReturnTo));
  }, [paramReturnTo]);

  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [orgName, setOrgName] = useState('');
  const [otp, setOtp] = useState('');
  const [devOtp, setDevOtp] = useState('');
  const [step, setStep] = useState<'form' | 'verify' | 'done'>('form');
  const [notice, setNotice] = useState<string | null>(null);
  const [errors, setErrors] = useState<FieldErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setFormError(null);

    const found = compact({
      fullName: validateFullName(fullName),
      email: validateEmail(email),
      password: validatePassword(password),
    });
    setErrors(found);
    if (Object.keys(found).length > 0) return;

    setBusy(true);
    try {
      const body = await postJson<RegistrationResponse>('/api/v1/auth/register', {
        fullName: fullName.trim(),
        email: email.trim(),
        password,
        ...(orgName.trim() ? { orgName: orgName.trim() } : {}),
      });
      setDevOtp(body.data?.devOtp ?? '');
      setStep('verify');
      setNotice('आपके ईमेल पर 6 अंकों का सत्यापन कोड भेजा गया है।');
    } catch (cause) {
      setFormError(
        cause instanceof ApiError
          ? cause.message
          : 'पंजीकरण नहीं हो सका। दोबारा कोशिश कीजिए।',
      );
    } finally {
      setBusy(false);
    }
  }

  async function confirm(event: React.FormEvent) {
    event.preventDefault();
    setFormError(null);
    const otpError = validateOtp(otp);
    if (otpError) {
      setErrors({ otp: otpError });
      return;
    }
    setErrors({});

    setBusy(true);
    try {
      await postJson<VerificationResponse>('/api/v1/auth/verify-email', {
        email: email.trim(),
        otp: otp.trim(),
      });
      setStep('done');
    } catch (cause) {
      setFormError(
        cause instanceof ApiError
          ? cause.message
          : 'सत्यापन पूरा नहीं हो सका। दोबारा कोशिश कीजिए।',
      );
    } finally {
      setBusy(false);
    }
  }

  async function resend() {
    setFormError(null);
    setNotice(null);
    setBusy(true);
    try {
      const body = await postJson<RegistrationResponse>('/api/v1/auth/verify-email/resend', {
        email: email.trim(),
      });
      if (body.data?.devOtp) setDevOtp(body.data.devOtp);
      setNotice('यदि इस पते को सत्यापन चाहिए, तो नया कोड भेज दिया गया है।');
    } catch (cause) {
      setFormError(
        cause instanceof ApiError
          ? cause.message
          : 'नया कोड नहीं भेजा जा सका।',
      );
    } finally {
      setBusy(false);
    }
  }

  if (step === 'done') {
    const loginHref = withReturnTo('/login', returnTo);
    return (
      <AuthShell
        eyebrow="NASVEN Account"
        title="ईमेल सत्यापित"
        intro="खाता तैयार है। अब लॉगिन कीजिए।"
      >
        <a
          href={loginHref}
          className="inline-block rounded-lg bg-signal-500 px-4 py-2.5 text-sm font-medium text-ink-950"
        >
          लॉगिन कीजिए
        </a>
      </AuthShell>
    );
  }

  if (step === 'verify') {
    return (
      <AuthShell
        eyebrow="NASVEN Account"
        title="ईमेल सत्यापित कीजिए"
        intro={`${email.trim()} पर भेजा गया 6 अंकों का कोड दर्ज कीजिए।`}
        footer={
          <>
            गलत पता?{' '}
            <button type="button" onClick={() => setStep('form')} className="text-signal-400 underline">
              वापस जाइए
            </button>
          </>
        }
      >
        {devOtp ? (
          <p className="mb-4 rounded-lg border border-signal-500/40 bg-signal-500/10 px-3 py-2 text-xs text-signal-300">
            डेवलपमेंट कोड: <strong>{devOtp}</strong>
          </p>
        ) : null}
        {notice ? (
          <p className="mb-4 text-sm leading-relaxed text-mist-300">{notice}</p>
        ) : null}

        <form onSubmit={confirm} noValidate>
          <FormField
            label="सत्यापन कोड"
            value={otp}
            onChange={setOtp}
            autoComplete="one-time-code"
            error={errors.otp}
            hint="6 अंकों का कोड"
            disabled={busy}
          />

          {formError ? (
            <p role="alert" className="mb-4 text-sm leading-relaxed text-alert-400">{formError}</p>
          ) : null}

          <button
            type="submit"
            disabled={busy}
            className="w-full rounded-lg bg-signal-500 px-4 py-2.5 text-sm font-semibold text-ink-950 disabled:opacity-50"
          >
            {busy ? 'सत्यापित हो रहा है…' : 'सत्यापित कीजिए'}
          </button>
        </form>

        <button
          type="button"
          onClick={resend}
          disabled={busy}
          className="mt-4 w-full text-center text-sm text-signal-400 underline disabled:opacity-50"
        >
          नया कोड भेजिए
        </button>
      </AuthShell>
    );
  }

  return (
    <AuthShell
      eyebrow="NASVEN Account"
      title="नया खाता बनाइए"
      intro="एक ही खाता — ज्योतिष, यज्ञ आश्रम और वैदिक OS, सबके लिए।"
      footer={
        <>
          पहले से खाता है?{' '}
          <a href={withReturnTo('/login', returnTo)} className="text-signal-400 underline">
            लॉगिन कीजिए
          </a>
        </>
      }
    >
      <form onSubmit={submit} noValidate>
        <FormField
          label="पूरा नाम"
          value={fullName}
          onChange={setFullName}
          autoComplete="name"
          error={errors.fullName}
          disabled={busy}
        />
        <FormField
          label="ईमेल"
          type="email"
          value={email}
          onChange={setEmail}
          autoComplete="email"
          error={errors.email}
          disabled={busy}
        />
        <FormField
          label="पासवर्ड"
          type="password"
          value={password}
          onChange={setPassword}
          autoComplete="new-password"
          error={errors.password}
          hint="कम से कम 8 अक्षर"
          disabled={busy}
        />
        <FormField
          label="संगठन का नाम (वैकल्पिक)"
          value={orgName}
          onChange={setOrgName}
          autoComplete="organization"
          required={false}
          hint="भरने पर आप उस संगठन के OWNER बनेंगे; खाली छोड़ने पर STUDENT।"
          disabled={busy}
        />

        {formError ? (
          <p role="alert" className="mb-4 text-sm leading-relaxed text-alert-400">{formError}</p>
        ) : null}

        <button
          type="submit"
          disabled={busy}
          className="w-full rounded-lg bg-signal-500 px-4 py-2.5 text-sm font-semibold text-ink-950 disabled:opacity-50"
        >
          {busy ? 'बना रहे हैं…' : 'खाता बनाइए'}
        </button>
      </form>
    </AuthShell>
  );
}

export default function RegisterPage() {
  return (
    <Suspense fallback={null}>
      <RegisterForm />
    </Suspense>
  );
}

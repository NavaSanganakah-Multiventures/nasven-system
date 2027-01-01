'use client';

import { Suspense, useEffect, useState, useSyncExternalStore } from 'react';
import { useSearchParams } from 'next/navigation';
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  MailCheck,
  UserPlus,
} from 'lucide-react';
import { RegistrationCheck } from '../../components/registration-check';
import { AuthShell } from '../../components/auth-shell';
import { FormField, hasAutofill } from '../../components/form-field';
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

const subscribeReturnTo = () => () => {};

function RegisterForm() {
  const params = useSearchParams();
  const paramReturnTo = safeReturnTo(params.get('return_to'));
  const returnTo = useSyncExternalStore(
    subscribeReturnTo,
    () => paramReturnTo ?? readReturnTo(null),
    () => paramReturnTo,
  );
  useEffect(() => {
    if (paramReturnTo) readReturnTo(paramReturnTo);
  }, [paramReturnTo]);

  const [token, setToken] = useState('');
  const [attempt, setAttempt] = useState(0);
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
    if (hasAutofill(event.currentTarget)) {
      setFormError('पासवर्ड को छोड़कर बाकी जानकारी अपने हाथ से भरें।');
      return;
    }
    setFormError(null);

    const found = compact({
      fullName: validateFullName(fullName),
      email: validateEmail(email),
      password: validatePassword(password),
    });
    setErrors(found);
    if (Object.keys(found).length > 0) return;

    if (!token) return setFormError('पहले सुरक्षा जाँच पूरी करें।');
    setBusy(true);
    try {
      const body = await postJson<RegistrationResponse>('/api/v2/auth/register', {
        turnstileToken: token,
        fullName: fullName.trim(),
        email: email.trim(),
        password,
        ...(orgName.trim() ? { orgName: orgName.trim() } : {}),
      });
      setDevOtp(body.data?.devOtp ?? '');
      setStep('verify');
      setNotice('आपके ईमेल पर 6 अंकों का सत्यापन कोड भेजा गया है।');
    } catch (cause) {
      setToken('');
      setAttempt(n => n + 1);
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
    if (hasAutofill(event.currentTarget)) {
      setFormError('पासवर्ड को छोड़कर बाकी जानकारी अपने हाथ से भरें।');
      return;
    }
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
        stepBadge="पंजीकरण पूर्ण"
        title="ईमेल सत्यापित हो गया"
        intro="आपका NASVEN खाता तैयार है। अब आप सभी जुड़े प्लेटफ़ॉर्म पर लॉगिन कर सकते हैं।"
      >
        <div className="mb-5 flex items-center gap-3 rounded-xl border border-signal-500/35 bg-signal-500/10 p-4 text-sm text-signal-300">
          <CheckCircle2 className="h-5 w-5 shrink-0 text-signal-400" aria-hidden="true" />
          <span>पहचान सत्यापित — अब अपने नए खाते से लॉगिन कीजिए।</span>
        </div>

        <a
          href={loginHref}
          className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-saffron-400 to-saffron-500 px-5 py-3 text-sm font-bold text-ink-950 shadow-lg shadow-saffron-500/20"
        >
          <span>लॉगिन कीजिए</span>
          <ArrowRight className="h-4 w-4" aria-hidden="true" />
        </a>
      </AuthShell>
    );
  }

  if (step === 'verify') {
    return (
      <AuthShell
        eyebrow="NASVEN Account"
        stepBadge="चरण 2 / 2 · ईमेल सत्यापन"
        title="ईमेल सत्यापित कीजिए"
        intro={`${email.trim()} पर भेजा गया 6 अंकों का कोड दर्ज कीजिए।`}
        footer={
          <span className="text-xs sm:text-sm">
            गलत ईमेल पता?{' '}
            <button
              type="button"
              onClick={() => setStep('form')}
              className="font-semibold text-saffron-300 underline underline-offset-4 hover:text-saffron-200"
            >
              वापस सुधारें
            </button>
          </span>
        }
      >
        {devOtp ? (
          <p className="mb-4 rounded-xl border border-signal-500/40 bg-signal-500/10 px-3.5 py-2.5 text-xs text-signal-300">
            डेवलपमेंट कोड: <strong className="font-mono">{devOtp}</strong>
          </p>
        ) : null}
        {notice ? (
          <div className="mb-4 flex items-center gap-2 rounded-xl border border-signal-500/35 bg-signal-500/10 px-3.5 py-2.5 text-xs text-signal-300">
            <MailCheck className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{notice}</span>
          </div>
        ) : null}

        <form onSubmit={confirm} noValidate>
          <FormField
            label="सत्यापन कोड"
            value={otp}
            onChange={setOtp}
            autoComplete="off"
            inputMode="numeric"
            maxLength={8}
            placeholder="6 अंकों का कोड"
            error={errors.otp}
            hint="मेल में आया कोड दर्ज करें"
            disabled={busy}
          />

          {formError ? (
            <div
              role="alert"
              className="mb-4 flex items-start gap-2 rounded-xl border border-alert-400/40 bg-alert-400/10 px-3.5 py-2.5 text-xs text-alert-400"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{formError}</span>
            </div>
          ) : null}

          <button
            type="submit"
            disabled={busy}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-saffron-400 to-saffron-500 px-4 py-3 text-sm font-bold text-ink-950 shadow-lg shadow-saffron-500/20 transition hover:from-saffron-300 hover:to-saffron-400 disabled:opacity-50"
          >
            <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
            <span>{busy ? 'सत्यापित हो रहा है…' : 'ईमेल सत्यापित करें'}</span>
          </button>
        </form>

        <button
          type="button"
          onClick={resend}
          disabled={busy}
          className="mt-4 w-full text-center text-xs font-medium text-signal-400 underline underline-offset-4 hover:text-signal-300 disabled:opacity-50"
        >
          नया कोड भेजिए
        </button>
      </AuthShell>
    );
  }

  return (
    <AuthShell
      eyebrow="NASVEN Account"
      stepBadge="चरण 1 / 2 · पंजीकरण"
      title="नया खाता बनाइए"
      intro="एक ही केंद्रीय पहचान — ज्योतिष, यज्ञ आश्रम और सभी NASVEN सेवाओं के लिए।"
      footer={
        <span className="text-xs sm:text-sm">
          पहले से खाता है?{' '}
          <a
            href={withReturnTo('/login', returnTo)}
            className="font-semibold text-saffron-300 underline underline-offset-4 hover:text-saffron-200"
          >
            लॉगिन कीजिए
          </a>
        </span>
      }
    >
      <form onSubmit={submit} noValidate>
        <p className="mb-4 text-xs leading-relaxed text-mist-300">
          पासवर्ड के अलावा सभी जानकारी खुद टाइप करें। ब्राउज़र से अपने आप भरी गई जानकारी स्वीकार नहीं होगी।
        </p>
        <FormField
          label="पूरा नाम"
          value={fullName}
          onChange={setFullName}
          autoComplete="off"
          placeholder="आपका शुभ नाम"
          error={errors.fullName}
          disabled={busy}
        />
        <FormField
          label="ईमेल पता"
          type="email"
          value={email}
          onChange={setEmail}
          autoComplete="off"
          inputMode="email"
          placeholder="name@example.com"
          error={errors.email}
          disabled={busy}
        />
        <FormField
          label="पासवर्ड"
          type="password"
          value={password}
          onChange={setPassword}
          autoComplete="new-password"
          placeholder="कम से कम 8 अक्षर"
          error={errors.password}
          hint="मज़बूत पासवर्ड रखें (कम से कम 8 अक्षर)"
          disabled={busy}
        />
        <FormField
          label="संगठन का नाम (वैकल्पिक)"
          value={orgName}
          onChange={setOrgName}
          autoComplete="off"
          placeholder="व्यक्तिगत उपयोग हेतु खाली छोड़ें"
          required={false}
          hint="भरने पर आप उस संगठन के OWNER बनेंगे; खाली छोड़ने पर व्यक्तिगत सदस्य।"
          disabled={busy}
        />

        {formError ? (
          <div
            role="alert"
            className="mb-4 flex items-start gap-2 rounded-xl border border-alert-400/40 bg-alert-400/10 px-3.5 py-2.5 text-xs text-alert-400"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{formError}</span>
          </div>
        ) : null}

        <RegistrationCheck key={attempt} onToken={setToken} retry={() => setAttempt(n => n + 1)} />
        <button
          type="submit"
          disabled={busy || !token}
          className="flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-saffron-400 to-saffron-500 px-4 py-3 text-sm font-bold text-ink-950 shadow-lg shadow-saffron-500/20 transition hover:from-saffron-300 hover:to-saffron-400 disabled:opacity-50"
        >
          <UserPlus className="h-4 w-4" aria-hidden="true" />
          <span>{busy ? 'खाता बन रहा है…' : 'आगे बढ़ें (खाता बनाएँ)'}</span>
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

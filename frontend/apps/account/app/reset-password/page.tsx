'use client';

import { Suspense, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { AlertCircle, ArrowRight, CheckCircle2, KeyRound } from 'lucide-react';
import { AuthShell } from '../../components/auth-shell';
import { FormField } from '../../components/form-field';
import { ApiError, postJson } from '../../lib/api';
import {
  compact,
  validateEmail,
  validateOtp,
  validatePassword,
  type FieldErrors,
} from '../../lib/validation';

const RESET_EMAIL_KEY = 'nasven.reset.email';

function ResetForm() {
  const params = useSearchParams();

  const [email, setEmail] = useState(
    () =>
      (typeof window !== 'undefined' ? sessionStorage.getItem(RESET_EMAIL_KEY) : null) ??
      params.get('email') ??
      '',
  );
  const [otp, setOtp] = useState('');
  const [password, setPassword] = useState('');
  const [errors, setErrors] = useState<FieldErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setFormError(null);

    const found = compact({
      email: validateEmail(email),
      otp: validateOtp(otp),
      password: validatePassword(password),
    });
    setErrors(found);
    if (Object.keys(found).length > 0) return;

    setBusy(true);
    try {
      await postJson('/api/v1/auth/reset-password', {
        email: email.trim(),
        otp: otp.trim(),
        newPassword: password,
      });
      setDone(true);
    } catch (cause) {
      setFormError(
        cause instanceof ApiError
          ? cause.message
          : 'पासवर्ड नहीं बदला जा सका। दोबारा कोशिश कीजिए।',
      );
    } finally {
      setBusy(false);
    }
  }

  if (done) {
    return (
      <AuthShell
        eyebrow="NASVEN Account"
        stepBadge="पासवर्ड अपडेट पूर्ण"
        title="नया पासवर्ड सेट हो गया"
        intro="अब आप अपने नए पासवर्ड से NASVEN के सभी प्लेटफ़ॉर्म पर लॉगिन कर सकते हैं।"
      >
        <div className="mb-5 flex items-center gap-3 rounded-xl border border-signal-500/35 bg-signal-500/10 p-4 text-sm text-signal-300">
          <CheckCircle2 className="h-5 w-5 shrink-0 text-signal-400" aria-hidden="true" />
          <span>आपका नया पासवर्ड सुरक्षित रूप से सहेज लिया गया है।</span>
        </div>

        <Link
          href="/login"
          className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-saffron-400 to-saffron-500 px-5 py-3 text-sm font-bold text-ink-950 shadow-lg shadow-saffron-500/20"
        >
          <span>लॉगिन पर जाइए</span>
          <ArrowRight className="h-4 w-4" aria-hidden="true" />
        </Link>
      </AuthShell>
    );
  }

  return (
    <AuthShell
      eyebrow="NASVEN Account"
      stepBadge="चरण 2 / 2 · नया पासवर्ड"
      title="नया पासवर्ड बनाइए"
      intro="ईमेल में प्राप्त सत्यापन कोड और अपना नया पासवर्ड नीचे दर्ज कीजिए।"
      footer={
        <Link
          href="/forgot-password"
          className="text-xs sm:text-sm font-semibold text-signal-400 underline underline-offset-4 hover:text-signal-300"
        >
          कोड नहीं मिला? दोबारा भेजिए
        </Link>
      }
    >
      <form onSubmit={submit} noValidate>
        <FormField
          label="ईमेल पता"
          type="email"
          value={email}
          onChange={setEmail}
          autoComplete="email"
          inputMode="email"
          placeholder="name@example.com"
          error={errors.email}
          disabled={busy}
        />
        <FormField
          label="सत्यापन कोड"
          value={otp}
          onChange={setOtp}
          autoComplete="one-time-code"
          inputMode="numeric"
          maxLength={8}
          placeholder="मेल में आया कोड"
          error={errors.otp}
          hint="मेल में आया कोड — 15 मिनट तक मान्य"
          disabled={busy}
        />
        <FormField
          label="नया पासवर्ड"
          type="password"
          value={password}
          onChange={setPassword}
          autoComplete="new-password"
          placeholder="कम से कम 8 अक्षर"
          error={errors.password}
          hint="कम से कम 8 अक्षर रखें"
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
          <KeyRound className="h-4 w-4" aria-hidden="true" />
          <span>{busy ? 'पासवर्ड बदला जा रहा है…' : 'पासवर्ड बदलें'}</span>
        </button>
      </form>
    </AuthShell>
  );
}

export default function ResetPasswordPage() {
  return (
    <Suspense fallback={null}>
      <ResetForm />
    </Suspense>
  );
}

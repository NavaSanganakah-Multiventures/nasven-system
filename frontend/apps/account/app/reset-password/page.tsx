'use client';

import { Suspense, useState } from 'react';
import { useSearchParams } from 'next/navigation';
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

/**
 * Step two of a password reset.
 *
 * The API takes { email, otp, newPassword } and enforces 8 characters itself; the
 * same rule is checked here first so a short password never costs a round trip.
 *
 * The address is read from sessionStorage, where /forgot-password left it, not from
 * the query string: a URL carrying an email address lands in history and in the
 * referrer of every later request. It stays editable, because a code sent to one
 * address may well be redeemed on a device where another was typed.
 */

const RESET_EMAIL_KEY = 'nasven.reset.email';
function ResetForm() {
  const params = useSearchParams();

  const [email, setEmail] = useState(
    () => sessionStorage.getItem(RESET_EMAIL_KEY) ?? params.get('email') ?? '',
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
        title="पासवर्ड बदल गया"
        intro="अब नए पासवर्ड से लॉगिन कीजिए।"
      >
        <a
          href="/login"
          className="inline-block rounded-lg bg-signal-500 px-4 py-2.5 text-sm font-medium text-ink-950"
        >
          लॉगिन पर जाइए
        </a>
      </AuthShell>
    );
  }

  return (
    <AuthShell
      eyebrow="NASVEN Account"
      title="नया पासवर्ड बनाइए"
      intro="मेल में आया कोड और अपना नया पासवर्ड डालिए।"
      footer={
        <a href="/forgot-password" className="text-signal-400 underline">
          कोड नहीं मिला? दोबारा भेजिए
        </a>
      }
    >
      <form onSubmit={submit} noValidate>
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
          label="सत्यापन कोड"
          value={otp}
          onChange={setOtp}
          autoComplete="one-time-code"
          error={errors.otp}
          hint="मेल में आया कोड — 15 मिनट तक चलेगा"
          disabled={busy}
        />
        <FormField
          label="नया पासवर्ड"
          type="password"
          value={password}
          onChange={setPassword}
          autoComplete="new-password"
          error={errors.password}
          hint="कम से कम 8 अक्षर"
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
          {busy ? 'बदल रहे हैं…' : 'पासवर्ड बदलिए'}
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

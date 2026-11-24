'use client';

import { useState } from 'react';
import { AuthShell } from '../../components/auth-shell';
import { FormField } from '../../components/form-field';
import { ApiError, postJson } from '../../lib/api';
import { validateEmail } from '../../lib/validation';

/**
 * Step one of a password reset: ask for the email, and send a code.
 *
 * The API deliberately answers the same thing whether or not the address exists —
 * "If an account exists with this email, a verification code has been dispatched."
 * This page must not undo that: it never says "no such account", because that one
 * sentence would turn the form into a way to discover who has an account here.
 *
 * The code arrives by email and is entered on /reset-password. It is an OTP, not a
 * link, so the email address is carried forward in the query string.
 */
export default function ForgotPasswordPage() {
  const [email, setEmail] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    const invalid = validateEmail(email);
    if (invalid) {
      setError(invalid);
      return;
    }

    setError(null);
    setBusy(true);
    try {
      await postJson('/api/v1/auth/forgot-password', { email: email.trim() });
      setSent(true);
    } catch (cause) {
      setError(
        cause instanceof ApiError
          ? cause.message
          : 'कोड नहीं भेजा जा सका। दोबारा कोशिश कीजिए।',
      );
    } finally {
      setBusy(false);
    }
  }

  if (sent) {
    return (
      <AuthShell
        eyebrow="NASVEN Account"
        title="कोड भेज दिया"
        intro="अगर इस ईमेल से कोई खाता है, तो एक सत्यापन कोड भेज दिया गया है। कोड 15 मिनट तक चलेगा।"
      >
        <a
          href={`/reset-password?email=${encodeURIComponent(email.trim())}`}
          className="inline-block rounded-lg bg-signal-500 px-4 py-2.5 text-sm font-medium text-ink-950"
        >
          कोड डालिए
        </a>
        <p className="mt-4 text-xs leading-relaxed text-mist-400">
          मेल नहीं मिला? स्पैम देखिए, और ईमेल का पता जाँचिए।
        </p>
      </AuthShell>
    );
  }

  return (
    <AuthShell
      eyebrow="NASVEN Account"
      title="पासवर्ड भूल गए?"
      intro="अपना ईमेल डालिए — हम एक सत्यापन कोड भेजेंगे।"
      footer={
        <a href="/login" className="text-signal-400 underline">लॉगिन पर वापस</a>
      }
    >
      <form onSubmit={submit} noValidate>
        <FormField
          label="ईमेल"
          type="email"
          value={email}
          onChange={setEmail}
          autoComplete="email"
          error={error ?? undefined}
          disabled={busy}
        />

        <button
          type="submit"
          disabled={busy || !email}
          className="w-full rounded-lg bg-signal-500 px-4 py-2.5 text-sm font-semibold text-ink-950 disabled:opacity-50"
        >
          {busy ? 'भेज रहे हैं…' : 'कोड भेजिए'}
        </button>
      </form>
    </AuthShell>
  );
}

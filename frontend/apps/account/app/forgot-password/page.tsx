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
 * The code arrives by email and is entered on /reset-password. The address is
 * handed over in sessionStorage rather than the query string: a URL containing
 * someone's email address ends up in browser history, in the referrer header of
 * every request the next page makes, and in any log in between. It is not a
 * secret, but it is not something to scatter either.
 */

const RESET_EMAIL_KEY = 'nasven.reset.email';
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
      sessionStorage.setItem(RESET_EMAIL_KEY, email.trim());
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

  async function resend() {
    setBusy(true);
    try {
      await postJson('/api/v1/auth/forgot-password', { email: email.trim() });
    } catch {
      // The API answers the same thing whether or not the address exists, so a
      // failure here is a network failure. Saying so is more useful than silence.
      setError('कोड दोबारा नहीं भेजा जा सका। थोड़ी देर बाद कोशिश कीजिए।');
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
          href="/reset-password"
          className="inline-block rounded-lg bg-signal-500 px-4 py-2.5 text-sm font-medium text-ink-950"
        >
          कोड डालिए
        </a>

        <div className="mt-5 border-t border-ink-700 pt-4">
          <p className="text-xs leading-relaxed text-mist-400">
            मेल नहीं मिला? स्पैम देखिए, और ईमेल का पता जाँचिए।
          </p>
          <button
            type="button"
            onClick={resend}
            disabled={busy}
            className="mt-3 text-sm text-signal-400 underline disabled:opacity-50"
          >
            {busy ? 'भेज रहे हैं…' : 'कोड दोबारा भेजिए'}
          </button>
          {error ? (
            <p role="alert" className="mt-2 text-xs leading-relaxed text-alert-400">{error}</p>
          ) : null}
        </div>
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

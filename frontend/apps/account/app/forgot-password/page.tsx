'use client';

import { useState } from 'react';
import Link from 'next/link';
import { AlertCircle, ArrowRight, KeyRound, MailCheck } from 'lucide-react';
import { AuthShell } from '../../components/auth-shell';
import { FormField } from '../../components/form-field';
import { ApiError, postJson } from '../../lib/api';
import { validateEmail } from '../../lib/validation';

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
      setError('कोड दोबारा नहीं भेजा जा सका। थोड़ी देर बाद कोशिश कीजिए।');
    } finally {
      setBusy(false);
    }
  }

  if (sent) {
    return (
      <AuthShell
        eyebrow="NASVEN Account"
        stepBadge="चरण 1 / 2 पूर्ण"
        title="सत्यापन कोड भेज दिया गया"
        intro="अगर इस ईमेल से कोई खाता पंजीकृत है, तो एक सत्यापन कोड भेजा गया है। यह कोड 15 मिनट तक मान्य रहेगा।"
      >
        <div className="mb-5 flex items-center gap-3 rounded-xl border border-signal-500/35 bg-signal-500/10 p-4 text-xs leading-relaxed text-signal-300">
          <MailCheck className="h-5 w-5 shrink-0 text-signal-400" aria-hidden="true" />
          <span>अपना इनबॉक्स या स्पैम फ़ोल्डर जाँचें और प्राप्त कोड अगले पृष्ठ पर डालें।</span>
        </div>

        <Link
          href="/reset-password"
          className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-saffron-400 to-saffron-500 px-5 py-3 text-sm font-bold text-ink-950 shadow-lg shadow-saffron-500/20"
        >
          <span>कोड डालकर पासवर्ड बदलें</span>
          <ArrowRight className="h-4 w-4" aria-hidden="true" />
        </Link>

        <div className="mt-5 border-t border-ink-700/80 pt-4">
          <p className="text-xs leading-relaxed text-mist-400">
            मेल नहीं मिला? स्पैम फ़ोल्डर देखें, या ईमेल पता फिर से जाँच लें।
          </p>
          <button
            type="button"
            onClick={resend}
            disabled={busy}
            className="mt-2.5 text-xs font-semibold text-signal-400 underline underline-offset-4 hover:text-signal-300 disabled:opacity-50"
          >
            {busy ? 'भेज रहे हैं…' : 'कोड दोबारा भेजिए'}
          </button>
          {error ? (
            <p role="alert" className="mt-2 flex items-center gap-1.5 text-xs text-alert-400">
              <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>{error}</span>
            </p>
          ) : null}
        </div>
      </AuthShell>
    );
  }

  return (
    <AuthShell
      eyebrow="NASVEN Account"
      stepBadge="पासवर्ड पुनर्प्राप्ति"
      title="पासवर्ड भूल गए?"
      intro="अपना पंजीकृत ईमेल डालिए — हम नया पासवर्ड सेट करने के लिए सत्यापन कोड भेजेंगे।"
      footer={
        <Link
          href="/login"
          className="text-xs sm:text-sm font-semibold text-saffron-300 underline underline-offset-4 hover:text-saffron-200"
        >
          ← लॉगिन पृष्ठ पर वापस जाएँ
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
          error={error ?? undefined}
          disabled={busy}
        />

        <button
          type="submit"
          disabled={busy || !email}
          className="flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-saffron-400 to-saffron-500 px-4 py-3 text-sm font-bold text-ink-950 shadow-lg shadow-saffron-500/20 transition hover:from-saffron-300 hover:to-saffron-400 disabled:opacity-50"
        >
          <KeyRound className="h-4 w-4" aria-hidden="true" />
          <span>{busy ? 'कोड भेजा जा रहा है…' : 'सत्यापन कोड भेजें'}</span>
        </button>
      </form>
    </AuthShell>
  );
}

'use client';

import { Suspense, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { AuthShell } from '../../components/auth-shell';
import { FormField } from '../../components/form-field';
import { ApiError, postJson } from '../../lib/api';
import { safeReturnTo } from '../../lib/redirect-policy';
import {
  compact,
  validateEmail,
  validateFullName,
  validatePassword,
  type FieldErrors,
} from '../../lib/validation';

/**
 * Registration.
 *
 * The API takes { email, password, fullName } and answers 201 with the new user,
 * and — because the route runs ssoAttachCookieMiddleware — it also sets the session
 * cookie. So a successful registration is a sign-in, not a step before one. The
 * screen says that rather than sending someone to /login they do not need.
 * It also accepts orgName, which is what decides whether the person becomes OWNER
 * of a new organisation or a STUDENT — so the field is optional and says so, rather
 * than silently defaulting someone into the wrong role.
 */

function RegisterForm() {
  const params = useSearchParams();
  const returnTo = safeReturnTo(params.get('return_to'));

  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [orgName, setOrgName] = useState('');
  const [errors, setErrors] = useState<FieldErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);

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
      await postJson('/api/v1/auth/register', {
        fullName: fullName.trim(),
        email: email.trim(),
        password,
        ...(orgName.trim() ? { orgName: orgName.trim() } : {}),
      });
      setDone(true);
    } catch (cause) {
      setBusy(false);
      setFormError(
        cause instanceof ApiError
          ? cause.message
          : 'पंजीकरण नहीं हो सका। दोबारा कोशिश कीजिए।',
      );
    }
  }

  if (done) {
    return (
      <AuthShell
        eyebrow="NASVEN Account"
        title="खाता बन गया"
        intro="आपकी पहचान तैयार है और आप लॉगिन हो चुके हैं।"
      >
        <a
          href={returnTo ?? '/login'}
          className="inline-block rounded-lg bg-signal-500 px-4 py-2.5 text-sm font-medium text-ink-950"
        >
          आगे बढ़िए
        </a>
      </AuthShell>
    );
  }

  return (
    <AuthShell
      eyebrow="NASVEN Account"
      title="नया खाता बनाइए"
      intro="एक ही खाता — Books, CRM, LMS, ज्योतिष और Portal, सबके लिए।"
      footer={
        <>
          पहले से खाता है?{' '}
          <a href="/login" className="text-signal-400 underline">लॉगिन कीजिए</a>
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

/**
 * Scaffold page for the NASVEN account app.
 *
 * This is deliberately empty of behaviour. It exists to prove that the app
 * builds, deploys and answers on account.nasven.com before any authentication
 * code is written on top of it. The login, register, password-reset, session and
 * user-management screens arrive in the PRs that follow, each one small enough to
 * review on its own.
 *
 * It says so on the page, in the user's language, because a half-built identity
 * provider that looks finished is worse than one that admits where it is.
 */

const planned = [
  { path: '/login', label: 'लॉगिन', note: 'ईमेल-पासवर्ड और 2FA' },
  { path: '/register', label: 'नया खाता', note: 'पंजीकरण और ईमेल सत्यापन' },
  { path: '/forgot-password', label: 'पासवर्ड भूल गए', note: 'मेल से रीसेट लिंक' },
  { path: '/profile', label: 'प्रोफ़ाइल', note: 'अपनी जानकारी और संगठन' },
  { path: '/sessions', label: 'सेशन', note: 'कहाँ-कहाँ लॉगिन है' },
  { path: '/users', label: 'यूज़र प्रबंधन', note: 'सिर्फ़ ADMIN और OWNER' },
];

export default function HomePage() {
  return (
    <main className="mx-auto flex min-h-screen max-w-3xl flex-col justify-center px-6 py-16">
      <p className="text-xs font-medium uppercase tracking-[0.2em] text-signal-400">
        NASVEN Account
      </p>

      <h1 className="mt-4 text-4xl font-semibold leading-tight text-mist-100 sm:text-5xl">
        एक पहचान, हर प्लेटफ़ॉर्म
      </h1>

      <p className="mt-5 max-w-xl text-base leading-relaxed text-mist-400">
        यह NASVEN का केंद्रीय पहचान केंद्र है। एक बार यहाँ लॉगिन कीजिए — और
        Books, CRM, LMS, ज्योतिष और Portal, हर जगह अपने आप लॉगिन रहिएगा।
      </p>

      <div className="mt-10 rounded-xl border border-ink-700 bg-ink-800/60 p-5">
        <p className="text-sm font-medium text-mist-100">
          यह ऐप अभी बन रहा है
        </p>
        <p className="mt-2 text-sm leading-relaxed text-mist-400">
          नीचे जो पन्ने दिख रहे हैं, वे अगले चरणों में जुड़ेंगे। तब तक कृपया
          किसी भी ऐप पर लॉगिन के लिए पुराने पन्ने का इस्तेमाल कीजिए — वे तब तक
          चालू रहेंगे जब तक यह केंद्र तैयार न हो जाए।
        </p>
      </div>

      <ul className="mt-8 divide-y divide-ink-700 border-y border-ink-700">
        {planned.map((item) => (
          <li
            key={item.path}
            className="flex items-baseline justify-between gap-4 py-3"
          >
            <span className="font-mono text-sm text-mist-100">{item.path}</span>
            <span className="text-right text-sm text-mist-400">
              {item.label} — {item.note}
            </span>
          </li>
        ))}
      </ul>

      <p className="mt-10 text-xs leading-relaxed text-mist-400">
        NavaSanganakah Multiventures (OPC) Private Limited · NASVEN
      </p>
    </main>
  );
}

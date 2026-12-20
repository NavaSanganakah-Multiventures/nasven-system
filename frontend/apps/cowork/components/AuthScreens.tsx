'use client';

// NASVEN Cowork — pre-auth surfaces: the session-check loading state and the
// guest landing card. Both are full-height screens with a single <main> target
// so the layout skip-link always lands on real content.

import { useSyncExternalStore } from 'react';
import { buildLoginUrl, getAccountOrigin } from '@/lib/api-client';

const noopSubscribe = () => () => undefined;
const readReason = () => new URLSearchParams(window.location.search).get('reason');
const serverReason = () => null;

export function BrandMark({ className = 'cw-brand-mark' }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
      <circle cx="16" cy="16" r="6.5" fill="currentColor" />
      <circle
        cx="16"
        cy="16"
        r="11.5"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeDasharray="4 5"
      />
    </svg>
  );
}

export function AuthLoadingScreen({ label = 'सत्र जाँचा जा रहा है…' }: { label?: string }) {
  return (
    <div className="cw-root">
      <main id="main-content" className="cw-screen" aria-busy="true" aria-live="polite">
        <div className="cw-loading">
          <span className="cw-spinner" aria-hidden="true" />
          <span>{label}</span>
        </div>
      </main>
    </div>
  );
}

/** Session check that never settles (gateway down): a way out instead of a spinner. */
export function AuthStalledScreen() {
  return (
    <div className="cw-root">
      <main id="main-content" className="cw-screen">
        <section className="cw-guest" aria-labelledby="cw-stalled-title">
          <div className="cw-alert" role="alert">
            <span>सत्र की जाँच इस समय पूरी नहीं हो पा रही है। नेटवर्क देखकर पुनः प्रयास करें।</span>
          </div>
          <h1 id="cw-stalled-title">नास्वेन कोवर्क</h1>
          <p className="cw-guest-lead">
            लॉगिन पृष्ठ खोलकर दोबारा साइन-इन किया जा सकता है।
          </p>
          <div className="cw-guestactions">
            <a className="cw-accent" href={buildLoginUrl('/')}>
              लॉगिन करें
            </a>
            <button type="button" className="cw-ghost" onClick={() => window.location.reload()}>
              पुनः प्रयास करें
            </button>
          </div>
        </section>
      </main>
    </div>
  );
}

const FEATURES = [
  {
    title: 'सहायक वार्तालाप',
    text: 'दस्तावेज़, आँकड़े और छवियों पर सीधी बातचीत — उत्तर स्ट्रीम होते हुए दिखते हैं।',
    icon: 'M4.5 6h15v10.5h-8L8 20v-3.5H4.5z',
  },
  {
    title: 'अपने सहायक और कौशल',
    text: 'बार-बार आने वाले कार्यों की विधि कौशल के रूप में सुरक्षित कीजिए और सहायक बनाइए।',
    icon: 'M12 3.5 13.8 9l5.5.3-4.4 3.4 1.5 5.3L12 14.9 7.6 18l1.5-5.3L4.7 9.3 10.2 9z',
  },
  {
    title: 'नियत कार्य और ज्ञान आधार',
    text: 'दैनिक सारांश तय समय पर चलाइए और अपने नोट्स एक जगह सुरक्षित रखिए।',
    icon: 'M12 7.5V12l3 2 M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18z',
  },
];

export function GuestLanding() {
  // Read `?reason=` after hydration without a setState-in-effect cascade.
  const reason = useSyncExternalStore(noopSubscribe, readReason, serverReason);
  const loginHref = buildLoginUrl('/', reason === 'session_expired' ? 'session_expired' : undefined);
  const accountOrigin = getAccountOrigin();

  return (
    <div className="cw-root">
      <main id="main-content" className="cw-screen">
        <section className="cw-guest" aria-labelledby="cw-guest-title">
          <div className="cw-guest-brand">
            <BrandMark />
            <div>
              <div className="cw-brand-name">नास्वेन</div>
              <div className="cw-brand-sub">कोवर्क वर्कस्पेस</div>
            </div>
          </div>

          {reason === 'session_expired' ? (
            <div className="cw-alert" role="alert">
              <span>आपका सत्र समाप्त हो गया था। सुरक्षा के लिए कृपया पुनः लॉगिन करें।</span>
            </div>
          ) : null}

          <h1 id="cw-guest-title">नास्वेन कोवर्क</h1>
          <p className="cw-guest-lead">
            आपका AI कार्यस्थल — दस्तावेज़ सारांश, ईमेल ड्राफ़्ट, प्रतिवेदन और नियत कार्य, सब एक ही
            नास्वेन खाते से।
          </p>

          <ul className="cw-guestfeats">
            {FEATURES.map((f) => (
              <li key={f.title}>
                <span className="cw-guestfeat-ic" aria-hidden="true">
                  <svg viewBox="0 0 24 24" className="cw-ic">
                    <path d={f.icon} />
                  </svg>
                </span>
                <span>
                  <strong>{f.title}</strong>
                  {f.text}
                </span>
              </li>
            ))}
          </ul>

          <div className="cw-guestactions">
            <a className="cw-accent" href={loginHref}>
              लॉगिन करें
            </a>
            <a className="cw-ghost" href="/register">
              नया खाता बनाएँ
            </a>
          </div>

          <div className="cw-guestlinks">
            <span>
              <a href={accountOrigin}>खाता केंद्र</a>
            </span>
            <span>
              <a href={`${accountOrigin}/forgot-password`}>पासवर्ड भूल गए?</a>
            </span>
            <span>एक ही लॉगिन सभी नास्वेन उत्पादों में चलता है।</span>
          </div>
        </section>
      </main>
    </div>
  );
}

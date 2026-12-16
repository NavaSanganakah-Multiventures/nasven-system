'use client';

// NASVEN Cowork — OpenID Connect (OIDC) handoff screen.
// Redirects /login -> /api/v1/oauth/authorize (PKCE) and /register -> account/register
// with return_to pointing back to the OIDC authorize transaction.

import { useEffect, useState } from 'react';
import { buildOidcEntryUrl } from '@/lib/oidc';
import { getAccountOrigin } from '@/lib/api-client';

export default function AccountAuthRedirect({
  path,
  withReturnTo,
}: {
  path: '/login' | '/register' | '/forgot-password';
  withReturnTo: boolean;
}) {
  const [href, setHref] = useState('');
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let active = true;
    const params = new URLSearchParams(window.location.search);
    buildOidcEntryUrl({
      path,
      next: withReturnTo ? params.get('next') : null,
      defaultNext: path === '/forgot-password' ? undefined : '/',
    })
      .then((url) => {
        if (!active) return;
        setHref(url);
        setFailed(false);
        window.location.replace(url);
      })
      .catch(() => {
        if (active) setFailed(true);
      });
    return () => {
      active = false;
    };
  }, [path, withReturnTo]);

  const heading =
    path === '/login'
      ? 'लॉगिन कीजिए'
      : path === '/register'
        ? 'नया खाता बनाइए'
        : 'पासवर्ड भूल गए?';

  return (
    <div className="cw-root">
      <main id="main-content" className="cw-screen">
        <div className="cw-guest cw-authcard" aria-live="polite">
          <h1 className="cw-authtitle">{heading}</h1>
          {failed ? (
            <div role="alert">
              <p className="cw-authtext">
                खाता सेवा से संपर्क नहीं हो सका। कृपया पुनः प्रयास करें या सीधे खाता केंद्र खोलें।
              </p>
              <div className="cw-guestactions cw-authactions">
                <button type="button" className="cw-accent" onClick={() => window.location.reload()}>
                  पुनः प्रयास करें
                </button>
                <a className="cw-ghost" href={getAccountOrigin()}>
                  खाता केंद्र खोलें
                </a>
              </div>
            </div>
          ) : (
            <>
              <div className="cw-loading cw-authloading">
                <span className="cw-spinner cw-spinner-sm" aria-hidden="true" />
                <span>NASVEN OpenID सेवा पर भेजा जा रहा है…</span>
              </div>
              {href ? (
                <div className="cw-guestactions cw-authactions">
                  <a className="cw-accent" href={href}>
                    आगे बढ़ें
                  </a>
                </div>
              ) : null}
            </>
          )}
        </div>
      </main>
    </div>
  );
}

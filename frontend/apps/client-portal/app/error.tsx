'use client';

/**
 * Route-level error boundary: a malformed API payload or render error shows a
 * recoverable NASVEN card instead of a white screen.
 */

import { AlertTriangle } from 'lucide-react';

export default function PortalError({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <main className="mx-auto w-full max-w-6xl px-4 py-10 sm:px-6">
      <section className="mt-12 rounded-2xl border border-line bg-ink-900/70 p-8 text-center">
        <AlertTriangle className="mx-auto h-8 w-8 text-alert-400" aria-hidden="true" />
        <h1 className="mt-3 text-lg font-semibold text-mist-100">कुछ गड़बड़ हो गई</h1>
        <p className="mx-auto mt-1 max-w-md text-sm text-mist-400">
          Page पूरी तरह लोड नहीं हो पाया। आप फिर कोशिश कर सकते हैं या थोड़ी देर बाद आ सकते हैं।
        </p>
        <button
          type="button"
          onClick={reset}
          className="mt-5 rounded-xl bg-saffron-500 px-5 py-2.5 text-sm font-semibold text-accent-contrast transition hover:bg-saffron-400"
        >
          फिर कोशिश करें
        </button>
      </section>
    </main>
  );
}

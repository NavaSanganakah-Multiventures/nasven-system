'use client';

/**
 * Client Portal — full-width states: initial loading, login required, list
 * load failure, and the honest empty state. Shared card styling comes from
 * lib/labels so the page and the detail panel stay visually identical.
 */

import { AlertTriangle, FolderKanban, Loader2, Lock } from 'lucide-react';
import { LOGIN_HREF } from '@/lib/api';
import { card } from '@/lib/labels';

export function PortalLoading() {
  return (
    <section className={`mt-12 p-8 text-center ${card}`} role="status" aria-live="polite">
      <Loader2 className="mx-auto h-6 w-6 animate-spin text-saffron-400" aria-hidden="true" />
      <p className="mt-3 text-sm text-mist-400">आपके projects लोड हो रहे हैं…</p>
    </section>
  );
}

export function PortalLoginRequired() {
  return (
    <section className={`mt-12 p-8 text-center ${card}`}>
      <Lock className="mx-auto h-8 w-8 text-saffron-400" aria-hidden="true" />
      <h2 className="mt-3 text-lg font-semibold text-mist-100">लॉगिन आवश्यक है</h2>
      <p className="mx-auto mt-1 max-w-md text-sm text-mist-400">
        Portal देखने के लिए अपने NASVEN account से login करें। Login के बाद आप इसी page पर वापस आ जाएँगे।
      </p>
      <a
        href={LOGIN_HREF}
        className="mt-5 inline-block rounded-xl bg-saffron-500 px-5 py-2.5 text-sm font-semibold text-accent-contrast transition hover:bg-saffron-400 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-saffron-300"
      >
        NASVEN Account से Login करें
      </a>
    </section>
  );
}

export function PortalLoadError({ message, onRetry }: { message: string; onRetry: () => void }) {
  return (
    <section className={`mt-12 p-8 text-center ${card}`}>
      <AlertTriangle className="mx-auto h-8 w-8 text-alert-400" aria-hidden="true" />
      <h2 className="mt-3 text-lg font-semibold text-mist-100">Projects लोड नहीं हो पाए</h2>
      <p role="alert" className="mx-auto mt-1 max-w-md text-sm text-mist-400">{message}</p>
      <button
        type="button"
        onClick={onRetry}
        className="mt-5 rounded-xl bg-saffron-500 px-5 py-2.5 text-sm font-semibold text-accent-contrast transition hover:bg-saffron-400"
      >
        फिर कोशिश करें
      </button>
    </section>
  );
}

export function PortalEmpty({ error }: { error?: string }) {
  return (
    <section className={`mt-12 p-8 text-center ${card}`}>
      <FolderKanban className="mx-auto h-8 w-8 text-saffron-400" aria-hidden="true" />
      <h2 className="mt-3 text-lg font-semibold text-mist-100">अभी कोई project नहीं मिला</h2>
      {error ? (
        // A failed refresh over an empty list is NOT a confirmed empty account.
        <p role="alert" className="mx-auto mt-1 max-w-md text-sm text-alert-400">
          सूची लोड नहीं हो पाई: {error}
        </p>
      ) : (
        <p className="mx-auto mt-1 max-w-md text-sm text-mist-400">
          जब आपका project शुरू होगा, उसकी स्थिति यहाँ दिखेगी। किसी सवाल के लिए हमसे संपर्क करें: info@navasanganakah.com
        </p>
      )}
    </section>
  );
}

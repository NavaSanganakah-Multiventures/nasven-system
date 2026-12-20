/* eslint-disable @next/next/no-html-link-for-pages */
'use client';

// A client crash must never leave a page that looks fine but ignores every
// tap. This boundary swaps the dead tree for a plain explanation and real
// links, which work even when the client router is the thing that broke.

import { useEffect } from 'react';

export default function AppError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error('[astrology] page error', error);
  }, [error]);

  return (
    <main className="mx-auto flex min-h-[70vh] w-full max-w-xl flex-col items-center justify-center px-4 py-16 text-center">
      <h1 className="mb-2 text-2xl font-bold text-foreground">पृष्ठ लोड नहीं हो सका</h1>
      <p className="mb-6 text-sm text-muted">
        कुछ तकनीकी समस्या आ गई। नीचे से पुनः प्रयास करें — आपका खाता व डेटा सुरक्षित है।
      </p>
      <div className="flex flex-wrap justify-center gap-3">
        <button
          type="button"
          onClick={reset}
          className="rounded-lg bg-accent px-4 py-2.5 text-sm font-semibold text-accent-contrast hover:bg-accent-strong"
        >
          पुनः प्रयास करें
        </button>
        <a
          href="/dashboard"
          className="rounded-lg border border-line px-4 py-2.5 text-sm font-semibold text-foreground hover:border-amber-500"
        >
          डैशबोर्ड
        </a>
        <a
          href="/"
          className="rounded-lg border border-line px-4 py-2.5 text-sm font-semibold text-foreground hover:border-amber-500"
        >
          मुख्य पृष्ठ
        </a>
      </div>
    </main>
  );
}

'use client';

// NASVEN Cowork - root error boundary (covers crashes in the root layout).
// It renders its own <html>/<body> because the layout may have failed.

import { useEffect } from 'react';
import './globals.css';

export default function CoworkGlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error('[cowork] global error:', error);
  }, [error]);

  return (
    <html lang="hi">
      <body>
        <main id="main-content" style={{ padding: '48px 20px', maxWidth: 560, margin: '0 auto' }}>
          <h1>क्षमा कीजिए</h1>
          <p>कुछ तकनीकी गड़बड़ी हुई। पुनः प्रयास करें।</p>
          <button type="button" onClick={reset} style={{ marginTop: 16, padding: '10px 18px' }}>
            पुनः प्रयास करें
          </button>
        </main>
      </body>
    </html>
  );
}

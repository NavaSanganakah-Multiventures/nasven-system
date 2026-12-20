'use client';

// NASVEN Cowork - route-level error boundary. A render or data crash shows a
// recoverable card instead of Next's default error page.

import { useEffect } from 'react';
import Link from 'next/link';

export default function CoworkError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error('[cowork] route error:', error);
  }, [error]);

  return (
    <div className="cw-root">
      <main id="main-content" className="cw-screen">
        <section className="cw-guest" aria-labelledby="cw-error-title">
          <div className="cw-alert" role="alert">
            <span>कुछ तकनीकी गड़बड़ी हुई। आपका डेटा सुरक्षित है।</span>
          </div>
          <h1 id="cw-error-title">क्षमा कीजिए</h1>
          <p className="cw-guest-lead">
            यह पृष्ठ लोड नहीं हो पाया। पुनः प्रयास करें या मुख्य पृष्ठ पर लौटें।
          </p>
          <div className="cw-guestactions">
            <button type="button" className="cw-accent" onClick={reset}>
              पुनः प्रयास करें
            </button>
            <Link className="cw-ghost" href="/">
              मुख्य पृष्ठ
            </Link>
          </div>
        </section>
      </main>
    </div>
  );
}

'use client';

import React, { useEffect } from 'react';
import Link from 'next/link';

/**
 * Route-level error boundary for the LMS app.
 * Without this file a single failing component (for example a live-session view
 * rendered with an empty session list) took the whole dashboard down with
 * "Application error: a client-side exception has occurred".
 */
export default function LmsError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error('[lms] route error:', error);
  }, [error]);

  return (
    <div className="min-h-screen bg-[#060913] text-slate-100 flex items-center justify-center px-4">
      <div className="max-w-md w-full p-8 rounded-2xl bg-slate-900/60 border border-slate-800 text-center space-y-4">
        <h1 className="text-lg font-bold font-serif text-slate-100">यह पृष्ठ लोड नहीं हो सका</h1>
        <p className="text-xs text-slate-400 leading-relaxed">
          किसी एक भाग में त्रुटि आई है, इसलिए पूरा डैशबोर्ड रोका गया है। नीचे दिए बटन से पुनः प्रयास
          करें — आपका लॉगिन सुरक्षित रहेगा।
        </p>
        {error?.digest ? (
          <p className="text-[10px] text-slate-600 font-mono">संदर्भ: {error.digest}</p>
        ) : null}
        <div className="flex items-center justify-center gap-2 pt-1">
          <button
            onClick={() => reset()}
            className="px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-semibold transition cursor-pointer"
          >
            पुनः प्रयास करें
          </button>
          <Link
            href="/dashboard"
            className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 text-xs font-semibold transition"
          >
            डैशबोर्ड पर लौटें
          </Link>
        </div>
      </div>
    </div>
  );
}

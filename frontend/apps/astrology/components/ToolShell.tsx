'use client';

/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Astrology NASA Frontend — Responsive Common Tool Page Shell
 * Supports: Seamless Guest calculation mode + Pro account callout banner.
 * Rule 06 / Rule 12 compliant: Sub-250 lines.
 */

import { ReactNode } from 'react';
import Link from 'next/link';
import { AlertTriangle, Sparkles, UserPlus } from 'lucide-react';
import { useAuth } from './AuthProvider';
import ResearchOutputNotice from './ResearchOutputNotice';

export default function ToolShell({
  title,
  subtitle,
  children,
  requiresAuth = false,
  showResearchNotice = true,
}: {
  title: string;
  subtitle?: string;
  children: ReactNode;
  requiresAuth?: boolean;
  showResearchNotice?: boolean;
}) {
  const { isLoggedIn } = useAuth();

  // Strict auth gate only if explicitly required by the caller
  if (requiresAuth && !isLoggedIn) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-16 text-center">
        <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl border border-amber-500/30 bg-amber-500/10 text-amber-400">
          <AlertTriangle className="h-7 w-7" />
        </div>
        <h1 className="mb-2 text-xl sm:text-2xl font-bold text-white">इस उपकरण हेतु लॉगिन आवश्यक है</h1>
        <p className="mb-6 text-sm text-slate-400">
          कुण्डली सहेजने या व्यक्तिगत अभिलेखों के लिए खाता आवश्यक है। निःशुल्क पंजीकरण में मासिक 50-100 गणनाएँ मिलती हैं।
        </p>
        <div className="flex flex-wrap justify-center gap-3">
          <Link
            href="/login"
            className="rounded-xl border border-amber-500/40 px-5 py-2.5 text-xs sm:text-sm text-amber-300 hover:bg-amber-500/10 transition"
          >
            लॉगिन करें
          </Link>
          <Link
            href="/register"
            className="rounded-xl bg-amber-500 px-5 py-2.5 text-xs sm:text-sm font-semibold text-black hover:bg-amber-400 transition"
          >
            निःशुल्क पंजीकरण करें
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-7xl px-3 sm:px-4 py-6 sm:py-8">
      {/* Gentle Guest notification banner if user is not logged in */}
      {!isLoggedIn && (
        <div className="mb-6 flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-xl border border-amber-500/20 bg-amber-500/5 px-4 py-3 text-xs">
          <div className="flex items-center gap-2 text-slate-300">
            <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-amber-500/20 text-amber-400 font-bold">
              ✓
            </span>
            <span>
              <strong>अतिथि मोड (Guest Mode):</strong> आप सीधे गणना कर सकते हैं। अपनी कुंडलियों को स्थायी सहेजने व उच्च कोटा हेतु निःशुल्क जुड़ें।
            </span>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            <Link
              href="/register"
              className="inline-flex items-center gap-1 rounded-lg bg-amber-500 px-3 py-1 font-semibold text-black hover:bg-amber-400 transition"
            >
              <UserPlus className="h-3 w-3" /> खाता बनाएं
            </Link>
          </div>
        </div>
      )}

      {/* Breadcrumb & Page Title */}
      <nav aria-label="Breadcrumb" className="mb-3 flex items-center gap-1.5 text-[11px] text-slate-400">
        <Link href="/" className="hover:text-amber-300 transition">मुख्य पृष्ठ</Link>
        <span>›</span>
        <Link href="/tools" className="hover:text-amber-300 transition">सभी उपकरण</Link>
        <span>›</span>
        <span className="text-amber-300/90 truncate">{title}</span>
      </nav>
      <header className="mb-6 sm:mb-8">
        <h1 className="text-xl sm:text-2xl md:text-3xl font-bold text-white tracking-tight">{title}</h1>
        {subtitle && <p className="mt-1.5 text-xs sm:text-sm text-slate-400 leading-relaxed">{subtitle}</p>}
      </header>

      {/* Main Tool Content */}
      <div className="min-h-[300px]">{children}</div>

      {/* Acharya Consultation Callout */}
      <div className="mt-8 flex flex-col sm:flex-row sm:items-center justify-between gap-4 rounded-xl border border-amber-500/30 bg-gradient-to-r from-amber-500/10 via-slate-900/60 to-slate-900/40 p-4 text-xs sm:text-sm">
        <div className="space-y-1">
          <p className="font-semibold text-amber-300 flex items-center gap-1.5">
            <Sparkles className="h-4 w-4 text-amber-400" />
            क्या आप इस गणना पर आचार्य जी से व्यक्तिगत मार्गदर्शन चाहते हैं?
          </p>
          <p className="text-slate-400 text-xs">
            विस्तृत जन्मपत्रिका विश्लेषण, दशा चक्र एवं काल-विधान-शास्त्र पर शैक्षिक मार्गदर्शन हेतु अपॉइंटमेंट लें।
          </p>
        </div>
        <Link
          href="/consult"
          className="inline-flex shrink-0 items-center justify-center rounded-lg bg-amber-500 px-4 py-2 font-semibold text-black hover:bg-amber-400 transition text-xs"
        >
          परामर्श अपॉइंटमेंट बुक करें →
        </Link>
      </div>

      {/* Mandatory compliance notice */}
      {showResearchNotice && (
        <div className="mt-6">
          <ResearchOutputNotice id="research-output-notice" />
        </div>
      )}
    </div>
  );
}

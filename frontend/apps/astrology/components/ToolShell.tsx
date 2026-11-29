'use client';

// Astrology NASA — Common tool page shell (title, subtitle, auth gate)

import { useRouter } from 'next/navigation';
import { AlertTriangle } from 'lucide-react';
import { ReactNode } from 'react';
import { useAuth } from './AuthProvider';
import ResearchOutputNotice from './ResearchOutputNotice';
import Link from 'next/link';

export default function ToolShell({
  title,
  subtitle,
  children,
  requiresAuth = true,
  showResearchNotice = true,
}: {
  title: string;
  subtitle?: string;
  children: ReactNode;
  requiresAuth?: boolean;
  showResearchNotice?: boolean;
}) {
  const { isLoggedIn } = useAuth();
  const router = useRouter();

  if (requiresAuth && !isLoggedIn) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-16 text-center">
        <AlertTriangle className="mx-auto mb-4 h-10 w-10 text-amber-500" />
        <h1 className="mb-2 text-xl font-bold text-white">गणना के लिए लॉगिन आवश्यक है</h1>
        <p className="mb-6 text-sm text-slate-400">
          हर गणना हमारे API-key / खाता प्रणाली से जुड़ी है। पहले पंजीकरण करें — निःशुल्क योजना में 50 API गणनाएँ प्रति माह मिलती हैं।
        </p>
        <div className="flex justify-center gap-3">
          <Link href="/login" className="rounded-lg border border-amber-500/40 px-5 py-2.5 text-sm text-amber-300 hover:bg-amber-500/10">
            लॉगिन करें
          </Link>
          <Link href="/register" className="rounded-lg bg-amber-500 px-5 py-2.5 text-sm font-semibold text-black hover:bg-amber-400">
            पंजीकरण करें
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-7xl px-4 py-8">
      <header className="mb-6">
        <h1 className="text-2xl font-bold text-white">{title}</h1>
        {subtitle && <p className="mt-1 text-sm text-slate-400">{subtitle}</p>}
      </header>
      {children}

      <div className="mt-6 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-500/30 bg-amber-500/5 px-4 py-3 text-xs">
        <span className="text-slate-300">
          इस गणना पर आचार्य से व्यक्तिगत परामर्श व विस्तृत विचार चाहिए?
        </span>
        <Link
          href="/consult"
          className="font-semibold text-amber-300 hover:text-amber-200 hover:underline"
        >
          परामर्श अपॉइंटमेंट बुक करें →
        </Link>
      </div>

      {/* Mandatory compliance notice — every calculator output must carry it (handbook §5.2) */}
      {showResearchNotice && <ResearchOutputNotice id="research-output-notice" />}
    </div>
  );
}
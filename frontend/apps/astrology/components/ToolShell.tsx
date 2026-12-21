'use client';

import type { ReactNode } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { AlertTriangle, ArrowRight, Sparkles, UserPlus } from 'lucide-react';
import { useAuth } from './AuthProvider';
import ResearchOutputNotice from './ResearchOutputNotice';
import { Alert } from './ui/Alert';
import { buttonVariants } from './ui/Button';
import { ASTROLOGY_TOOLS_CATALOG } from '@/lib/tools-catalog';
import { cn } from '@/lib/cn';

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
  const { isLoggedIn, isAuthReady, isAuthChecking } = useAuth();
  // An in-flight check is not a logout; hold the wall until it settles.
  const authSettled = isAuthReady && !isAuthChecking;
  const pathname = usePathname();
  const current = ASTROLOGY_TOOLS_CATALOG.find((tool) => tool.href === pathname);
  const related = current
    ? ASTROLOGY_TOOLS_CATALOG.filter(
        (tool) => tool.category === current.category && tool.href !== current.href
      ).slice(0, 3)
    : [];

  // Hold the login wall until hydration ends; otherwise a signed-in person
  // briefly sees "login required" on a hard refresh.
  if (requiresAuth && !authSettled) {
    return (
      <main className="mx-auto w-full max-w-2xl px-4 py-16 text-center sm:px-6">
        <p className="text-sm text-muted">लोड हो रहा है…</p>
      </main>
    );
  }

  if (requiresAuth && !isLoggedIn) {
    return (
      <main className="mx-auto flex w-full max-w-2xl flex-col items-center px-4 py-16 text-center sm:px-6">
        <span className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl border border-accent/30 bg-accent/10 text-accent">
          <AlertTriangle className="h-7 w-7" aria-hidden="true" />
        </span>
        <h1 className="mb-2 text-xl font-bold text-foreground sm:text-2xl">
          इस उपकरण हेतु लॉगिन आवश्यक है
        </h1>
        <p className="mb-6 max-w-md text-sm text-muted">
          कुंडली सहेजने या व्यक्तिगत अभिलेखों के लिए खाता आवश्यक है। निःशुल्क पंजीकरण में मासिक 50–100
          गणनाएँ मिलती हैं।
        </p>
        <div className="flex flex-wrap justify-center gap-3">
          <Link href="/login" className={buttonVariants({ variant: 'secondary' })}>
            लॉगिन करें
          </Link>
          <Link href="/register" className={buttonVariants({ variant: 'primary' })}>
            निःशुल्क पंजीकरण करें
          </Link>
        </div>
      </main>
    );
  }

  return (
    <main className="mx-auto w-full max-w-7xl px-4 py-6 sm:px-6 sm:py-8">
      {authSettled && !isLoggedIn ? (
        <Alert tone="info" className="mb-6">
          <span className="font-semibold text-foreground">अतिथि मोड:</span> आप सीधे गणना कर सकते हैं।
          कुंडलियों को स्थायी सहेजने व उच्च कोटा हेतु निःशुल्क जुड़ें।
          <Link
            href="/register"
            className="ml-2 inline-flex items-center gap-1 font-semibold text-accent hover:underline"
          >
            <UserPlus className="h-3 w-3" aria-hidden="true" /> खाता बनाएं
          </Link>
        </Alert>
      ) : null}

      <nav aria-label="Breadcrumb" className="mb-3 flex items-center gap-1.5 text-[11px] text-muted">
        <Link href="/" className="transition hover:text-accent">
          मुख्य पृष्ठ
        </Link>
        <span aria-hidden="true">›</span>
        <Link href="/tools" className="transition hover:text-accent">
          सभी उपकरण
        </Link>
        <span aria-hidden="true">›</span>
        <span className="truncate text-accent">{title}</span>
      </nav>

      <header className="mb-6 sm:mb-8">
        <h1 className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl">{title}</h1>
        {subtitle ? (
          <p className="mt-2 max-w-3xl text-xs leading-relaxed text-muted sm:text-sm">{subtitle}</p>
        ) : null}
      </header>

      <div className="min-h-[300px]">{children}</div>

      {related.length > 0 ? (
        <section aria-labelledby="related-tools" className="mt-10">
          <div className="mb-3 flex items-center justify-between">
            <h2 id="related-tools" className="text-sm font-semibold text-foreground">
              संबंधित उपकरण
            </h2>
            <Link href="/tools" className="text-[11px] font-medium text-accent hover:underline">
              सभी देखें →
            </Link>
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            {related.map((tool) => (
              <Link
                key={tool.href}
                href={tool.href}
                className="group flex items-start gap-3 rounded-xl border border-line bg-surface/60 p-4 transition hover:border-accent/40 hover:bg-surface"
              >
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-accent/20 bg-accent/10 text-accent">
                  <tool.icon className="h-4 w-4" aria-hidden="true" />
                </span>
                <span>
                  <span className="block text-xs font-semibold text-foreground group-hover:text-accent">
                    {tool.title}
                  </span>
                  <span className="mt-0.5 block text-[11px] leading-relaxed text-muted">
                    {tool.desc}
                  </span>
                </span>
              </Link>
            ))}
          </div>
        </section>
      ) : null}

      <section className="mt-8 flex flex-col justify-between gap-4 rounded-2xl border border-accent/30 bg-gradient-to-r from-accent/10 via-surface/60 to-surface/40 p-5 sm:flex-row sm:items-center">
        <div className="space-y-1">
          <p className="flex items-center gap-1.5 text-sm font-semibold text-accent">
            <Sparkles className="h-4 w-4" aria-hidden="true" />
            इस गणना पर आचार्य जी से व्यक्तिगत मार्गदर्शन चाहते हैं?
          </p>
          <p className="text-xs leading-relaxed text-muted">
            विस्तृत जन्मपत्रिका विश्लेषण, दशा चक्र एवं शास्त्रीय मार्गदर्शन हेतु अपॉइंटमेंट लें।
          </p>
        </div>
        <Link href="https://consult.astro.nasven.com" className={cn(buttonVariants({ size: 'sm' }), 'shrink-0')}>
          परामर्श बुक करें <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
        </Link>
      </section>

      {showResearchNotice ? (
        <div className="mt-6">
          <ResearchOutputNotice id="research-output-notice" />
        </div>
      ) : null}
    </main>
  );
}

import type { Metadata } from 'next';
import Link from 'next/link';
import { ArrowLeft, ShieldCheck } from 'lucide-react';
import { OFFLINE_APP_PRIVACY, ENTITY } from '@/components/legalContent';
import { GlobalDisclaimer } from '@/components/GlobalDisclaimer';

/**
 * Standalone, indexable page for the offline Android app.
 *
 * The Play Store listing needs a URL whose content matches what the app does;
 * the modal in the footer is not linkable, so this page exists at
 * /astrology-offline/privacy-policy and is the address to paste into Play.
 */

export const metadata: Metadata = {
  title: `${OFFLINE_APP_PRIVACY.title} | ${ENTITY.brand}`,
  description: OFFLINE_APP_PRIVACY.summary,
  alternates: {
    canonical: '/astrology-offline/privacy-policy'
  },
  openGraph: {
    title: `${OFFLINE_APP_PRIVACY.title} | ${ENTITY.brand}`,
    description: OFFLINE_APP_PRIVACY.summary,
    type: 'article',
    url: '/astrology-offline/privacy-policy'
  },
  twitter: {
    card: 'summary',
    title: `${OFFLINE_APP_PRIVACY.title} | ${ENTITY.brand}`,
    description: OFFLINE_APP_PRIVACY.summary
  },
  robots: {
    index: true,
    follow: true
  }
};

/** The placeholder is for counsel; the public page must not print it. */
function effectiveLabel(value: string): string {
  if (!value || value.startsWith('[CONFIRM')) {
    return 'Effective from the date of publication';
  }
  return `Effective ${value}`;
}

export default function OfflineAppPrivacyPage() {
  return (
    <main className="min-h-screen bg-background text-slate-100">
      <div className="mx-auto max-w-3xl px-5 py-10 sm:px-8 sm:py-16">
        <Link
          href="/"
          className="inline-flex items-center gap-2 text-xs text-slate-400 transition-colors hover:text-cyan-300"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to {ENTITY.brand}
        </Link>

        <header className="mt-8 border-b border-slate-800 pb-6">
          <div className="inline-flex items-center gap-2 rounded-full border border-cyan-500/30 bg-cyan-500/10 px-3 py-1 text-[11px] font-medium uppercase tracking-widest text-cyan-300">
            <ShieldCheck className="h-3.5 w-3.5" />
            Offline app · no data collected
          </div>

          <h1 className="mt-4 text-2xl font-bold leading-tight text-foreground sm:text-3xl">
            {OFFLINE_APP_PRIVACY.title}
          </h1>
          <p className="mt-2 text-sm text-slate-400">{OFFLINE_APP_PRIVACY.summary}</p>

          <dl className="mt-5 grid gap-2 text-xs text-slate-400 sm:grid-cols-2">
            <div>
              <dt className="text-slate-500">Publisher</dt>
              <dd className="text-slate-300">{ENTITY.name}</dd>
            </div>
            <div>
              <dt className="text-slate-500">Application</dt>
              <dd className="text-slate-300">
                NASVEN Jyotish (Offline) · com.nasven.astrology.offline
              </dd>
            </div>
            <div>
              <dt className="text-slate-500">Version</dt>
              <dd className="text-slate-300">{effectiveLabel(OFFLINE_APP_PRIVACY.effective)}</dd>
            </div>
            <div>
              <dt className="text-slate-500">Data collected</dt>
              <dd className="text-slate-300">None</dd>
            </div>
          </dl>
        </header>

        <article className="mt-8 space-y-8">
          {OFFLINE_APP_PRIVACY.sections.map((section) => (
            <section key={section.heading}>
              <h2 className="text-base font-bold text-foreground sm:text-lg">{section.heading}</h2>
              <div className="mt-2 space-y-2">
                {section.body.map((paragraph, index) => (
                  <p key={index} className="text-sm leading-relaxed text-slate-300">
                    {paragraph}
                  </p>
                ))}
              </div>
            </section>
          ))}
        </article>

        <footer className="mt-12 border-t border-slate-800 pt-6 text-xs text-slate-500">
          <p>
            {ENTITY.name} · CIN {ENTITY.cin}
          </p>
          <p className="mt-1">{ENTITY.registeredOffice}</p>
          <p className="mt-4">
            This page is the authoritative version for the Android application. The website and
            platform are covered by the{' '}
            <Link href="/legal/privacy" className="text-cyan-400 underline-offset-2 hover:underline">
              general Privacy Policy
            </Link>
            .
          </p>
          <GlobalDisclaimer className="mt-6 border-t border-slate-800/60 pt-4 text-justify" />
        </footer>
      </div>
    </main>
  );
}

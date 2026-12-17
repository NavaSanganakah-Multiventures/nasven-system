import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ENTITY, LEGAL_DOCUMENTS, type LegalDocument } from '@/components/legalContent';
import { GlobalDisclaimer } from '@/components/GlobalDisclaimer';

/**
 * Public legal pages (startup-readiness audit 2026-12-13): real, indexable
 * routes replacing modal-only documents, so Privacy/Terms/Refund/Cookie/
 * Grievance are shareable URLs for AWS Activate, payment gateways and users.
 */
const SLUG_TO_TITLE: Record<string, string> = {
  privacy: 'Privacy Policy',
  terms: 'Terms of Service',
  refund: 'Refund & Cancellation',
  cookies: 'Cookie Policy',
  disclosures: 'Legal Disclosures',
  governance: 'Corporate Governance',
  grievance: 'Grievance Officer',
  'app-privacy': 'App Privacy Policy',
};

function docForSlug(slug: string): LegalDocument | null {
  const title = SLUG_TO_TITLE[slug];
  return title ? LEGAL_DOCUMENTS[title] ?? null : null;
}

export function generateStaticParams() {
  return Object.keys(SLUG_TO_TITLE).map((slug) => ({ slug }));
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const doc = docForSlug(slug);
  if (!doc) return {};
  return {
    title: `${doc.title} — Nasven`,
    description: doc.summary,
    alternates: { canonical: `/legal/${slug}` },
    openGraph: {
      title: `${doc.title} — Nasven`,
      description: doc.summary,
      url: `https://www.nasven.com/legal/${slug}`,
      type: 'website',
    },
  };
}

export default async function LegalPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const doc = docForSlug(slug);
  if (!doc) notFound();

  return (
    <div className="min-h-screen bg-background text-slate-100">
      <header className="border-b border-slate-800">
        <div className="mx-auto flex max-w-3xl items-center justify-between px-4 py-5 sm:px-6">
          <Link href="/" className="flex items-center gap-3">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-cyan-500 to-indigo-600 font-bold text-foreground">N</span>
            <span className="font-bold text-foreground">Nasven</span>
          </Link>
          <Link href="/" className="text-sm text-cyan-300 hover:underline">← Back to home</Link>
        </div>
      </header>

      <main className="mx-auto max-w-3xl px-4 py-12 sm:px-6">
        <h1 className="text-3xl font-extrabold text-foreground sm:text-4xl">{doc.title}</h1>
        <p className="mt-3 text-slate-300">{doc.summary}</p>
        <p className="mt-2 text-xs font-mono text-slate-500">Effective: {doc.effective}</p>

        <div className="mt-10 space-y-8">
          {doc.sections.map((section) => (
            <section key={section.heading}>
              <h2 className="text-base font-bold text-foreground">{section.heading}</h2>
              {section.body.map((paragraph, i) => (
                <p key={i} className="mt-2 text-sm leading-relaxed text-slate-300">{paragraph}</p>
              ))}
            </section>
          ))}
        </div>

        <footer className="mt-14 border-t border-slate-800 pt-6 text-xs text-slate-500">
          <p>{ENTITY.name} · CIN {ENTITY.cin}</p>
          <p className="mt-1">{ENTITY.registeredOffice}</p>
          <GlobalDisclaimer className="mt-6 border-t border-slate-800/60 pt-4 text-justify" />
        </footer>
      </main>
    </div>
  );
}

import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { SITE_URL } from '@/lib/site';
import { LEGAL_DOCS, LEGAL_SLUGS, getLegalDoc } from '@/lib/legal/registry';
import { COMPANY, pick, type Lang } from '@/lib/legal/types';
import { LanguageSwitcher } from '@/components/language-switcher';

const LOCALES: Lang[] = ['en', 'hi'];

/** Mandatory global website footer disclaimer (Brand Compliance §5.1) — verbatim. */
const FOOTER_DISCLAIMER =
  'DISCLAIMER: Nasven is a digital research and educational initiative of NavaSanganakah Multiventures (OPC) Private Limited. All tools, algorithms, courses, and content provided on this platform are intended strictly for educational, cultural, historical, and scientific research purposes. We approach Vedic literature and astrological frameworks purely as computational astronomy, data modeling, and a science of statistical probabilities. Nasven does not make deterministic predictions, guarantee specific life outcomes, or offer medical, legal, financial, or psychological advice.';

const LABELS = {
  back: { en: 'Back to home', hi: 'मुख्य पृष्ठ' },
  updated: { en: 'Last updated', hi: 'अंतिम अद्यतन' },
  other: { en: 'Other policies', hi: 'अन्य नीतियाँ' },
  contact: { en: 'Contact', hi: 'संपर्क' },
} as const;

export const dynamicParams = false;

export function generateStaticParams() {
  return LOCALES.flatMap((lang) => LEGAL_SLUGS.map((slug) => ({ lang, slug })));
}

export async function generateMetadata(props: {
  params: Promise<{ lang: Lang; slug: string }>;
}): Promise<Metadata> {
  const { lang, slug } = await props.params;
  const doc = getLegalDoc(slug);
  if (!doc) return {};

  const title = `${pick(doc.title, lang)} | ${COMPANY.legalName}`;
  const description = pick(doc.summary, lang);
  const url = `${SITE_URL}/${lang}/legal/${doc.slug}`;

  return {
    title,
    description,
    alternates: {
      canonical: url,
      languages: {
        en: `${SITE_URL}/en/legal/${doc.slug}`,
        hi: `${SITE_URL}/hi/legal/${doc.slug}`,
        'x-default': `${SITE_URL}/en/legal/${doc.slug}`,
      },
    },
    openGraph: {
      title,
      description,
      url,
      type: 'article',
      siteName: COMPANY.legalName,
      locale: lang === 'hi' ? 'hi_IN' : 'en_US',
      images: [{ url: `${SITE_URL}/og-image.png`, width: 1200, height: 630, alt: COMPANY.legalName }],
    },
    twitter: { card: 'summary_large_image', title, description, images: [`${SITE_URL}/og-image.png`] },
  };
}

export default async function LegalPage(props: {
  params: Promise<{ lang: Lang; slug: string }>;
}) {
  const { lang, slug } = await props.params;
  const doc = getLegalDoc(slug);
  if (!doc) notFound();

  const address = lang === 'hi' ? COMPANY.addressHi : COMPANY.address;
  const others = LEGAL_DOCS.filter((item) => item.slug !== doc.slug);

  return (
    <main className="min-h-screen bg-background text-foreground">
      <div className="mx-auto max-w-3xl px-6 py-16">
        <div className="flex items-center justify-between">
          <Link
            href={`/${lang}`}
            className="text-sm text-foreground/50 transition-colors hover:text-foreground"
          >
            ← {pick(LABELS.back, lang)}
          </Link>
          <LanguageSwitcher currentLang={lang} />
        </div>

        <h1 className="mt-8 font-serif text-4xl leading-tight">{pick(doc.title, lang)}</h1>
        <p className="mt-4 text-foreground/60">{pick(doc.summary, lang)}</p>
        <p className="mt-3 font-mono text-xs uppercase tracking-widest text-foreground/40">
          {pick(LABELS.updated, lang)}: {doc.updated}
        </p>

        <div className="mt-12 space-y-10">
          {doc.sections.map((section) => (
            <section key={section.heading.en}>
              <h2 className="font-serif text-xl text-foreground">{pick(section.heading, lang)}</h2>
              <div className="mt-3 space-y-3">
                {section.body.map((paragraph) => (
                  <p
                    key={paragraph.en.slice(0, 40)}
                    className="text-sm leading-relaxed text-foreground/70"
                  >
                    {pick(paragraph, lang)}
                  </p>
                ))}
              </div>
            </section>
          ))}
        </div>

        <div className="mt-16 border-t border-line pt-8">
          <h2 className="font-mono text-xs uppercase tracking-widest text-foreground/40">
            {pick(LABELS.contact, lang)}
          </h2>
          <p className="mt-3 text-sm text-foreground/70">{COMPANY.legalName}</p>
          <p className="text-sm text-foreground/60">CIN {COMPANY.cin} · NIC {COMPANY.nic}</p>
          <p className="mt-2 text-sm text-foreground/60">{address}</p>
          <p className="mt-2 text-sm text-foreground/60">
            <a href={`mailto:${COMPANY.email}`} className="hover:text-foreground">
              {COMPANY.email}
            </a>
            {' · '}
            <a href={`tel:${COMPANY.phone}`} className="hover:text-foreground">
              {COMPANY.phone}
            </a>
          </p>
        </div>

        {others.length > 0 && (
          <nav className="mt-10 border-t border-line pt-8">
            <h2 className="font-mono text-xs uppercase tracking-widest text-foreground/40">
              {pick(LABELS.other, lang)}
            </h2>
            <ul className="mt-4 flex flex-wrap gap-x-6 gap-y-2">
              {others.map((item) => (
                <li key={item.slug}>
                  <Link
                    href={`/${lang}/legal/${item.slug}`}
                    className="text-sm text-foreground/60 underline-offset-4 hover:text-foreground hover:underline"
                  >
                    {pick(item.title, lang)}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        )}

        <p className="mt-12 border-t border-line pt-8 text-xs leading-relaxed text-foreground/35">
          {FOOTER_DISCLAIMER}
        </p>
      </div>
    </main>
  );
}

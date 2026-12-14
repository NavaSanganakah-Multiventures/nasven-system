import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { SITE_URL } from '@/lib/site';
import { LEGAL_DOCS } from '@/lib/legal/registry';
import { COMPANY, pick, type Lang } from '@/lib/legal/types';
import { LanguageSwitcher } from '@/components/language-switcher';

const LOCALES: Lang[] = ['en', 'hi'];

/** Mandatory global website footer disclaimer (Brand Compliance §5.1) — verbatim, matches [slug] page. */
const FOOTER_DISCLAIMER =
  'DISCLAIMER: Nasven is a digital research and educational initiative of NavaSanganakah Multiventures (OPC) Private Limited. All tools, algorithms, courses, and content provided on this platform are intended strictly for educational, cultural, historical, and scientific research purposes. We approach Vedic literature and astrological frameworks purely as computational astronomy, data modeling, and a science of statistical probabilities. Nasven does not make deterministic predictions, guarantee specific life outcomes, or offer medical, legal, financial, or psychological advice.';

const LABELS = {
  back: { en: 'Back to home', hi: 'मुख्य पृष्ठ' },
  heading: { en: 'Legal Policies', hi: 'विधिक नीतियाँ' },
  intro: {
    en: 'All policies governing this website and its digital products, in one place.',
    hi: 'इस वेबसाइट और इसके डिजिटल उत्पादों को नियंत्रित करने वाली सभी नीतियाँ, एक ही स्थान पर।',
  },
} as const;

export const dynamicParams = false;

export function generateStaticParams() {
  return LOCALES.map((lang) => ({ lang }));
}

export async function generateMetadata(props: {
  params: Promise<{ lang: Lang }>;
}): Promise<Metadata> {
  const { lang } = await props.params;
  if (!LOCALES.includes(lang)) return {};
  const title = `${pick(LABELS.heading, lang)} | ${COMPANY.legalName}`;
  const description = pick(LABELS.intro, lang);
  const url = `${SITE_URL}/${lang}/legal`;

  return {
    title,
    description,
    alternates: {
      canonical: url,
      languages: {
        en: `${SITE_URL}/en/legal`,
        hi: `${SITE_URL}/hi/legal`,
        'x-default': `${SITE_URL}/en/legal`,
      },
    },
    openGraph: {
      title,
      description,
      url,
      type: 'website',
      siteName: COMPANY.legalName,
      locale: lang === 'hi' ? 'hi_IN' : 'en_US',
      images: [{ url: `${SITE_URL}/og-image.png`, width: 1200, height: 630, alt: COMPANY.legalName }],
    },
    twitter: { card: 'summary_large_image', title, description, images: [`${SITE_URL}/og-image.png`] },
  };
}

export default async function LegalIndexPage(props: { params: Promise<{ lang: Lang }> }) {
  const { lang } = await props.params;
  if (!LOCALES.includes(lang)) notFound();

  return (
    <main className="min-h-screen bg-background text-foreground">
      <div className="mx-auto max-w-3xl px-6 py-16">
        <div className="flex items-center justify-between">
          <Link href={`/${lang}`} className="text-sm text-white/50 transition-colors hover:text-white">
            ← {pick(LABELS.back, lang)}
          </Link>
          <LanguageSwitcher currentLang={lang} />
        </div>

        <h1 className="mt-8 font-serif text-4xl leading-tight">{pick(LABELS.heading, lang)}</h1>
        <p className="mt-4 text-white/60">{pick(LABELS.intro, lang)}</p>

        <ul className="mt-12 space-y-4">
          {LEGAL_DOCS.map((doc) => (
            <li key={doc.slug}>
              <Link
                href={`/${lang}/legal/${doc.slug}`}
                className="block rounded-xl border border-white/10 p-5 transition-colors hover:border-white/30"
              >
                <span className="font-serif text-xl text-white">{pick(doc.title, lang)}</span>
                <span className="mt-1 block text-sm text-white/60">{pick(doc.summary, lang)}</span>
                <span className="mt-2 block font-mono text-[11px] uppercase tracking-widest text-white/40">
                  /{lang}/legal/{doc.slug}
                </span>
              </Link>
            </li>
          ))}
        </ul>

        <p className="mt-12 border-t border-white/10 pt-8 text-xs leading-relaxed text-white/35">
          {FOOTER_DISCLAIMER}
        </p>
      </div>
    </main>
  );
}

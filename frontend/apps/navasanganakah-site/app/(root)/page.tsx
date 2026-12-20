import type { Metadata } from 'next';
import { SITE_URL } from '@/lib/site';

/**
 * Root route. The site lives under /[lang]; anyone landing on "/" is sent to
 * their language: the preferred-lang cookie (set by the language switcher)
 * first, then navigator.language, then English. The build is a static
 * export, so the redirect is done with a meta refresh plus a script —
 * no server-side redirect is available.
 */
const DEFAULT_LOCALE = 'en';

export const metadata: Metadata = {
  title: 'NavaSanganakah Multiventures | Product Development Company',
  description:
    'DPIIT-recognized startup delivering software development, AI and machine learning, web and mobile apps, and cloud infrastructure across India.',
  robots: { index: false, follow: true },
  alternates: { canonical: `${SITE_URL}/${DEFAULT_LOCALE}` },
};

export default function RootIndex() {
  return (
    <>
      <meta httpEquiv="refresh" content={`0; url=/${DEFAULT_LOCALE}`} />
      <script
        dangerouslySetInnerHTML={{
          __html: `try{var m=document.cookie.match(/preferred-lang=(en|hi)/);var l=m?m[1]:((navigator.language||'en').toLowerCase().indexOf('hi')===0?'hi':'en');}catch(e){var l='${DEFAULT_LOCALE}';}window.location.replace('/'+l+window.location.search+window.location.hash);`,
        }}
      />
      <main className="min-h-screen bg-background text-foreground flex items-center justify-center p-6">
        <p className="text-sm text-foreground/60">
          <a href={`/${DEFAULT_LOCALE}`} className="underline underline-offset-4 hover:text-foreground">
            Continue to NavaSanganakah Multiventures
          </a>
        </p>
      </main>
    </>
  );
}

import type {Metadata} from 'next';
import './globals.css';
import { AuthProvider } from '@/components/AuthProvider';
import SessionExpiredRedirect from '@/components/SessionExpiredRedirect';
import Navbar from '@/components/Navbar';
import Footer from '@/components/Footer';
import { getMetadataBase, getSiteUrl } from '@/lib/seo';

const SITE_URL = getSiteUrl();

export const metadata: Metadata = {
  metadataBase: getMetadataBase(),
  title: {
    default: 'NASVEN Jyotish — वैदिक ज्योतिष एवं काल-विधान गणना मंच',
    template: '%s | NASVEN Jyotish',
  },
  description:
    'NASVEN Jyotish — शुद्ध वैदिक ज्योतिष, जन्म कुंडली, पंचांग, दशा, अष्टकवर्ग, मुहूर्त, गुण मिलान एवं काल-विधान शास्त्र गणना मंच।',
  keywords: [
    'Vedic Astrology',
    'Kundli',
    'Panchang',
    'Muhurat',
    'Ashtakavarga',
    'Vimshottari Dasha',
    'Matchmaking',
    'NASVEN Jyotish',
    'वैदिक ज्योतिष',
    'जन्म कुंडली',
  ],
  openGraph: {
    title: 'NASVEN Jyotish — वैदिक ज्योतिष एवं काल-विधान गणना मंच',
    description:
      'शुद्ध वैदिक ज्योतिष, जन्म कुंडली, पंचांग, दशा, मुहूर्त और गुण मिलान के लिए स्वदेशी गणना मंच।',
    url: SITE_URL,
    siteName: 'NASVEN Jyotish',
    locale: 'hi_IN',
    type: 'website',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'NASVEN Jyotish — वैदिक ज्योतिष एवं काल-विधान गणना मंच',
    description:
      'जन्म कुंडली, पंचांग, दशा, अष्टकवर्ग, मुहूर्त और गुण मिलान के लिए स्वदेशी वैदिक ज्योतिष मंच।',
  },
  robots: {
    index: true,
    follow: true,
  },
};

// Runs before paint so the correct theme is applied without a flash.
const themeScript = `(function(){try{var s=localStorage.getItem('nasven-theme');var d=s?s==='dark':window.matchMedia('(prefers-color-scheme: dark)').matches;var r=document.documentElement;r.classList.toggle('dark',d);r.style.colorScheme=d?'dark':'light';}catch(e){document.documentElement.classList.add('dark');}})();`;

const jsonLd = {
  '@context': 'https://schema.org',
  '@graph': [
    {
      '@type': 'Organization',
      name: 'NASVEN Jyotish — NavaSanganakah Multiventures',
      url: SITE_URL,
      email: 'info@navasanganakah.com',
    },
    {
      '@type': 'WebSite',
      name: 'NASVEN Jyotish',
      url: SITE_URL,
      inLanguage: 'hi-IN',
    },
  ],
};

export default function RootLayout({children}: {children: React.ReactNode}) {
  return (
    <html lang="hi" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{__html: themeScript}} />
      </head>
      <body className="flex min-h-screen flex-col bg-background text-foreground antialiased">
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{__html: JSON.stringify(jsonLd).replace(/</g, '\\u003c')}}
        />
        <AuthProvider>
          <SessionExpiredRedirect />
          <a href="#main" className="skip-link">
            मुख्य सामग्री पर जाएँ
          </a>
          <Navbar />
          <div id="main" className="flex-1">
            {children}
          </div>
          <Footer />
        </AuthProvider>
      </body>
    </html>
  );
}
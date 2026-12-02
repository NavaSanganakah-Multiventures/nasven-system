import type {Metadata} from 'next';
import './globals.css';
import { AuthProvider } from '@/components/AuthProvider';
import Navbar from '@/components/Navbar';
import Footer from '@/components/Footer';

const SITE_URL =
  process.env.NEXT_PUBLIC_SITE_URL?.replace(/\/$/, '') || 'https://astrology.nasven.com';

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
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
  alternates: {
    canonical: '/',
  },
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
    <html lang="hi">
      <body suppressHydrationWarning className="flex min-h-screen flex-col">
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{__html: JSON.stringify(jsonLd)}}
        />
        <AuthProvider>
          <Navbar />
          <div className="flex-1">{children}</div>
          <Footer />
        </AuthProvider>
      </body>
    </html>
  );
}
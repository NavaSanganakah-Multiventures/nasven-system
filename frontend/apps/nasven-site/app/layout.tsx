import type {Metadata} from 'next';
import './globals.css';
import { ENTITY } from '@/components/legalContent';

export const metadata: Metadata = {
  metadataBase: new URL('https://www.nasven.com'),
  title: 'Nasven — Sovereign Vedic & Computational Systems',
  description:
    'Official portal for Nasven, building sovereign Vedic astrology, Yagya Ashram portals, and self-hosted computational infrastructure. A registered unit of NavaSanganakah Multiventures (OPC) Private Limited.',
  icons: {
    icon: '/favicon.svg',
  },
  alternates: {
    canonical: '/',
  },
  openGraph: {
    title: 'Nasven — Sovereign Vedic & Computational Systems',
    description:
      'Official technology brand and registered unit of NavaSanganakah Multiventures (OPC) Private Limited.',
    url: 'https://www.nasven.com',
    type: 'website',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Nasven — Sovereign Vedic & Computational Systems',
    description:
      'Official technology brand and registered unit of NavaSanganakah Multiventures (OPC) Private Limited.',
  },
};

const organizationJsonLd = {
  '@context': 'https://schema.org',
  '@type': 'Organization',
  name: ENTITY.name,
  legalName: ENTITY.name,
  url: 'https://www.nasven.com',
  email: 'info@navasanganakah.com',
  foundingDate: '2026-10-16',
  identifier: {
    '@type': 'PropertyValue',
    propertyID: 'CIN',
    value: ENTITY.cin,
  },
  address: {
    '@type': 'PostalAddress',
    streetAddress: 'Ward No. 02, Gindorhaat, Biaora',
    addressLocality: 'Biaora',
    addressRegion: 'Madhya Pradesh',
    postalCode: '465677',
    addressCountry: 'IN',
  },
  contactPoint: {
    '@type': 'ContactPoint',
    email: 'info@navasanganakah.com',
    telephone: '+91-9669509950',
    contactType: 'customer service',
    availableLanguage: ['en', 'hi'],
  },
};

export default function RootLayout({children}: {children: React.ReactNode}) {
  return (
    <html lang="en" className="dark scroll-smooth">
      <body className="bg-[#070b14] text-slate-100 antialiased selection:bg-cyan-500/30 selection:text-cyan-200" suppressHydrationWarning>
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(organizationJsonLd).replace(/</g, '\\u003c') }}
        />
        {children}
      </body>
    </html>
  );
}
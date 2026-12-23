import type {Metadata} from 'next';
import './globals.css';
import { ENTITY } from '@/components/legalContent';

export const metadata: Metadata = {
  metadataBase: new URL('https://www.nasven.com'),
  title: 'NASVEN — AI Research, Deep Technology & IKS',
  description:
    'NASVEN researches AI systems, computational science and Indian Knowledge Systems, and develops software and products from validated work.',
  icons: {
    icon: '/favicon.svg',
  },
  alternates: {
    canonical: '/',
  },
  openGraph: {
    title: 'NASVEN — AI Research, Deep Technology & IKS',
    description:
      'AI and deep-technology research and product development, with Vedic and Indian Knowledge Systems as a central pillar.',
    url: 'https://www.nasven.com',
    type: 'website',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'NASVEN — AI Research, Deep Technology & IKS',
    description:
      'AI and deep-technology research and product development, with Vedic and Indian Knowledge Systems as a central pillar.',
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
      <body className="bg-background text-foreground antialiased selection:bg-cyan-500/30 selection:text-cyan-200" suppressHydrationWarning>
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(organizationJsonLd).replace(/</g, '\\u003c') }}
        />
        {children}
      </body>
    </html>
  );
}

import { notFound } from 'next/navigation';
import '../globals.css';
import type { Metadata } from 'next';
import { SITE_URL } from '@/lib/site';

const supportedLocales = ['en', 'hi'] as const;
type Locale = (typeof supportedLocales)[number];

const OG_IMAGE = `${SITE_URL}/og-image.png`;

export async function generateMetadata(
  props: { params: Promise<{ lang: 'en' | 'hi' }> }
): Promise<Metadata> {
  const params = await props.params;
  const baseUrl = SITE_URL;

  const title = params.lang === 'hi'
    ? 'नवसंगणकः मल्टीवेंचर्स | संप्रभु गणनात्मक बुद्धिमत्ता और भारतीय ज्ञान प्रणाली'
    : 'NavaSanganakah Multiventures | Sovereign Computational Intelligence & IKS';

  const description = params.lang === 'hi'
    ? 'DPIIT मान्यता प्राप्त डीप-टेक स्टार्टअप — शून्य-भ्रम निर्धारणात्मक पार्सर, खगोलीय गणना इंजन और पाणिनीय भाषाविज्ञान पर आधारित संप्रभु एआई अवसंरचना।'
    : 'DPIIT-recognized deep-tech startup (Startup India) building zero-hallucination deterministic parsers, astronomical ephemeris engines, and sovereign AI infrastructure rooted in Paninian linguistics.';

  return {
    title,
    description,
    keywords: [
      'deterministic AI',
      'Vedic computation',
      'Paninian parser',
      'Nava Sanskritam',
      'ephemeris engine',
      'sovereign AI infrastructure',
      'Indian Knowledge Systems',
      'Startup India',
      'DPIIT',
      'Navasanganakah',
      'Madhya Pradesh',
    ],
    metadataBase: new URL(baseUrl),
    alternates: {
      canonical: `${baseUrl}/${params.lang}`,
      languages: {
        en: `${baseUrl}/en`,
        hi: `${baseUrl}/hi`,
        'x-default': `${baseUrl}/en`,
      },
    },
    icons: {
      icon: '/icon.svg',
      apple: '/apple-icon.png',
    },
    openGraph: {
      title,
      description,
      url: `${baseUrl}/${params.lang}`,
      siteName: 'NavaSanganakah Multiventures',
      locale: params.lang === 'hi' ? 'hi_IN' : 'en_US',
      type: 'website',
      images: [
        {
          url: OG_IMAGE,
          width: 1200,
          height: 630,
          alt: 'NavaSanganakah Multiventures — Sovereign Computational Intelligence & IKS',
        },
      ],
    },
    twitter: {
      card: 'summary_large_image',
      title,
      description,
      images: [OG_IMAGE],
    },
    robots: {
      index: true,
      follow: true,
    },
  };
}

export async function generateStaticParams() {
  return [{ lang: 'en' }, { lang: 'hi' }];
}

export default async function RootLayout(
  props: {
    children: React.ReactNode;
    params: Promise<{ lang: string }>;
  }
) {
  const params = await props.params;

  if (!supportedLocales.includes(params.lang as Locale)) {
    notFound();
  }

  const {
    children
  } = props;

  return (
    <html lang={params.lang} className="dark">
      <body className="bg-background text-foreground antialiased font-sans" suppressHydrationWarning>
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: JSON.stringify({
              "@context": "https://schema.org",
              "@type": "Organization",
              "@id": `${SITE_URL}/#organization`,
              name: "NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED",
              legalName: "NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED",
              identifier: "U62011MP2026OPC087708",
              foundingDate: "2026-10-16",
              url: SITE_URL,
              email: "info@navasanganakah.com",
              telephone: "+91-9669509950",
              description: "DPIIT-recognized deep-tech startup building sovereign computational intelligence — deterministic Vedic computation, Paninian parsers and production products (Nasven Astrology, Yagya Ashram, Vartalekh) on our own infrastructure.",
              award: "DPIIT Startup India Recognition — Certificate No. DIPP291795 (issued 03-11-2026, valid up to 15-10-2036)",
              address: {
                "@type": "PostalAddress",
                streetAddress: "C/O Dheerendra Tripathi, Ward No. 02, Gindorhaat",
                addressLocality: "Biaora, Rajgarh",
                addressRegion: "Madhya Pradesh",
                postalCode: "465677",
                addressCountry: "IN",
              },
              contactPoint: [
                { "@type": "ContactPoint", telephone: "+91-9669509950", contactType: "customer service", areaServed: "IN", availableLanguage: ["en", "hi"] },
              ],
              openingHoursSpecification: {
                "@type": "OpeningHoursSpecification",
                dayOfWeek: ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"],
                opens: "09:00",
                closes: "16:00",
              },
              sameAs: [
                "https://twitter.com/navasanganakah",
                "https://instagram.com/navasanganakah",
                "https://facebook.com/navasanganakah",
                "https://github.com/NavaSanganakah-Multiventures",
                "https://sanskritam.navasanganakah.com",
              ],
              founder: {
                "@type": "Person",
                "@id": "https://www.acharypdt.com/#person",
                name: "Acharya Pandit Dheerendra Tripathi",
                jobTitle: "Founder",
                url: "https://www.acharypdt.com/",
                sameAs: [
                  "https://twitter.com/acharypdt",
                  "https://instagram.com/acharypdt",
                  "https://facebook.com/acharypdt",
                ],
                knowsAbout: ["Sanskrit Programming", "Nava Engine", "Software Engineering", "Artificial Intelligence"],
              },
            }),
          }}
        />
        {children}
      </body>
    </html>
  );
}
import { notFound } from 'next/navigation';
import '../globals.css';
import type { Metadata } from 'next';
import { SITE_URL } from '@/lib/site';

const supportedLocales = ['en', 'hi'] as const;
type Locale = (typeof supportedLocales)[number];

export async function generateMetadata(
  props: { params: Promise<{ lang: 'en' | 'hi' }> }
): Promise<Metadata> {
  const params = await props.params;
  const baseUrl = SITE_URL;

  const title = params.lang === 'hi'
    ? 'NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | नवसंगणकः'
    : 'NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Elite Software & AI';

  const description = params.lang === 'hi'
    ? 'NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED - सॉफ्टवेयर विकास, एआई अनुसंधान, पुस्तक प्रकाशन और क्लाउड होस्टिंग का आधिकारिक पोर्टल। नव संस्कृतम् (.ns) का घर।'
    : 'NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED - Official enterprise platform for Software Development, AI Research, Book Publishing, and Cloud Infrastructure. Home of Nava Sanskritam (.ns).';

  return {
    title,
    description,
    metadataBase: new URL(baseUrl),
    alternates: {
      canonical: `${baseUrl}/${params.lang}`,
      languages: {
        en: `${baseUrl}/en`,
        hi: `${baseUrl}/hi`,
        'x-default': `${baseUrl}/en`,
      },
    },
    openGraph: {
      title,
      description,
      url: `${baseUrl}/${params.lang}`,
      siteName: 'NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED',
      locale: params.lang === 'hi' ? 'hi_IN' : 'en_US',
      type: 'website',
    },
    twitter: {
      card: 'summary_large_image',
      title,
      description,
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
              description: "NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED - Elite Software, AI Solutions, Vedic Computing, Publishing, and Cloud Infrastructure.",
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
                { "@type": "ContactPoint", telephone: "+1-202-221-3132", contactType: "customer service", areaServed: "US", availableLanguage: ["en"] },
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
                birthDate: "2005-12-31",
                sameAs: [
                  "https://twitter.com/acharypdt",
                  "https://instagram.com/acharypdt",
                  "https://facebook.com/acharypdt",
                  "https://www.google.com/search?kgmid=/g/11v1b2r1d6&hl=en-IN&q=Acharya+Pandit+Dheerendra+Tripathi",
                  "https://www.google.com/search?kgmid=/g/11qpxllj79&hl=en-IN&q=Acharya+Pandit+Dheerendra+Tripathi",
                ],
                knowsAbout: ["Sanskrit Programming", "Nava Engine", "Vedic Sciences"],
              },
              subOrganization: {
                "@type": "Organization",
                "@id": "https://www.yagyaashram.com/#organization",
                name: "Yagya Ashram",
                url: "https://www.yagyaashram.com/",
                sameAs: [
                  "https://twitter.com/yagyaashram",
                  "https://instagram.com/yagyaashram",
                  "https://facebook.com/yagyaashram",
                ],
              },
            }),
          }}
        />
        {children}
      </body>
    </html>
  );
}

import React from 'react';
import { Helmet } from 'react-helmet-async';
import { SITE } from '../data/site';

interface SEOProps {
  title: string;
  description: string;
  keywords?: string;
  canonicalPath?: string;
  image?: string;
  type?: string;
  robots?: string;
  jsonLd?: Record<string, unknown> | Record<string, unknown>[];
}

const DEFAULT_KEYWORDS =
  'आचार्य पंडित धीरेन्द्र त्रिपाठी, वैदिक ज्योतिषी, ज्योतिषाचार्य, खगोलीय गणितज्ञ, कुंडली विश्लेषण, ज्योतिष परामर्श, मुहूर्त, वास्तु शास्त्र, विवाह मिलान, ब्यावरा, राजगढ़, मध्य प्रदेश, Vedic Astrologer, Astronomical Mathematician, Kundli, Biaora';

export default function SEO({
  title,
  description,
  keywords = DEFAULT_KEYWORDS,
  canonicalPath = '/',
  image = 'https://images.unsplash.com/photo-1534796636912-3b95b3ab5986?auto=format&fit=crop&q=80&w=1200',
  type = 'website',
  robots = 'index, follow',
  jsonLd,
}: SEOProps) {
  const url = `${SITE.url}${canonicalPath.startsWith('/') ? canonicalPath : `/${canonicalPath}`}`;
  const fullTitle = title.includes(SITE.name) ? title : `${title} | ${SITE.name}`;
  const schemas = jsonLd ? (Array.isArray(jsonLd) ? jsonLd : [jsonLd]) : [];

  return (
    <Helmet>
      <html lang="hi" />
      <title>{fullTitle}</title>
      <meta name="title" content={fullTitle} />
      <meta name="description" content={description} />
      <meta name="keywords" content={keywords} />
      <link rel="canonical" href={url} />
      <meta name="robots" content={robots} />
      <meta name="author" content={SITE.name} />
      <meta name="theme-color" content="#fbf7ef" />

      <meta property="og:type" content={type} />
      <meta property="og:site_name" content={SITE.name} />
      <meta property="og:url" content={url} />
      <meta property="og:title" content={fullTitle} />
      <meta property="og:description" content={description} />
      <meta property="og:image" content={image} />
      <meta property="og:locale" content="hi_IN" />

      <meta name="twitter:card" content="summary_large_image" />
      <meta name="twitter:url" content={url} />
      <meta name="twitter:title" content={fullTitle} />
      <meta name="twitter:description" content={description} />
      <meta name="twitter:image" content={image} />

      {schemas.map((schema, index) => (
        <script key={index} type="application/ld+json">
          {JSON.stringify(schema)}
        </script>
      ))}
    </Helmet>
  );
}

export const personSchema = {
  '@context': 'https://schema.org',
  '@type': 'Person',
  name: SITE.name,
  alternateName: SITE.nameEn,
  jobTitle: 'वैदिक ज्योतिषाचार्य एवं खगोलीय गणितज्ञ',
  description:
    'आचार्य पंडित धीरेन्द्र त्रिपाठी — वैदिक ज्योतिषाचार्य, खगोलीय गणितज्ञ तथा नवसंगणक मल्टीवेंचर्स (OPC) प्रा. लि. के संस्थापक एवं निदेशक।',
  url: SITE.url,
  telephone: SITE.phoneRaw,
  email: SITE.email,
  worksFor: {
    '@type': 'Organization',
    name: SITE.company.legalName,
    identifier: SITE.company.cin,
    url: SITE.company.website,
  },
  address: {
    '@type': 'PostalAddress',
    streetAddress: 'यज्ञ आश्रम, वार्ड नं. 02, गिंदौरहाट',
    addressLocality: 'ब्यावरा',
    addressRegion: 'मध्य प्रदेश',
    postalCode: '465677',
    addressCountry: 'IN',
  },
  sameAs: SITE.socials.map((social) => social.url),
  knowsAbout: [
    'वैदिक ज्योतिष',
    'खगोलीय गणित',
    'कुंडली विश्लेषण',
    'मुहूर्त निर्धारण',
    'वास्तु शास्त्र',
    'संस्कृत',
  ],
};

export const serviceSchema = {
  '@context': 'https://schema.org',
  '@type': 'ProfessionalService',
  name: SITE.name,
  description: SITE.tagline,
  url: SITE.url,
  telephone: SITE.phoneRaw,
  email: SITE.email,
  image: 'https://images.unsplash.com/photo-1534796636912-3b95b3ab5986?auto=format&fit=crop&q=80&w=1200',
  priceRange: '₹₹',
  areaServed: ['भारत', 'India', 'Worldwide'],
  address: {
    '@type': 'PostalAddress',
    streetAddress: 'यज्ञ आश्रम, वार्ड नं. 02, गिंदौरहाट',
    addressLocality: 'ब्यावरा',
    addressRegion: 'मध्य प्रदेश',
    postalCode: '465677',
    addressCountry: 'IN',
  },
  openingHoursSpecification: {
    '@type': 'OpeningHoursSpecification',
    dayOfWeek: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'],
    opens: '09:00',
    closes: '18:00',
  },
  founder: { '@type': 'Person', name: SITE.name },
};

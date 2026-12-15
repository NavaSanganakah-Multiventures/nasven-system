import type { MetadataRoute } from 'next';

export const dynamic = 'force-static';

const SITE_URL = 'https://www.nasven.com';

// Last substantive revision of the legal set (audit phase 1 publication).
const LEGAL_LAST_MODIFIED = new Date('2026-12-13');

const LEGAL_SLUGS = [
  'privacy',
  'terms',
  'refund',
  'cookies',
  'disclosures',
  'governance',
  'grievance',
  'app-privacy',
];

export default function sitemap(): MetadataRoute.Sitemap {
  return [
    {
      url: `${SITE_URL}/`,
      lastModified: LEGAL_LAST_MODIFIED,
      changeFrequency: 'weekly',
      priority: 1.0,
    },
    {
      url: `${SITE_URL}/astrology-offline/privacy-policy`,
      lastModified: LEGAL_LAST_MODIFIED,
      changeFrequency: 'monthly',
      priority: 0.5,
    },
    ...LEGAL_SLUGS.map((slug) => ({
      url: `${SITE_URL}/legal/${slug}`,
      lastModified: LEGAL_LAST_MODIFIED,
      changeFrequency: 'monthly' as const,
      priority: 0.6,
    })),
  ];
}

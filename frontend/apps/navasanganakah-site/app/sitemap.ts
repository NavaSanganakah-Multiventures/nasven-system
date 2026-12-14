export const dynamic = "force-static";
import { MetadataRoute } from 'next'
import { SITE_URL } from '@/lib/site'
import { LEGAL_SLUGS, getLegalDoc } from '@/lib/legal/registry'

const LOCALES = ['en', 'hi'] as const;

export default function sitemap(): MetadataRoute.Sitemap {
  const baseUrl = SITE_URL

  const legalPages: MetadataRoute.Sitemap = LOCALES.flatMap((lang) =>
    LEGAL_SLUGS.map((slug) => ({
      url: `${baseUrl}/${lang}/legal/${slug}`,
      // Doc's own revision date — not build time (audit 2026-12-13).
      lastModified: new Date(getLegalDoc(slug)?.updated ?? '2026-12-13'),
      changeFrequency: 'yearly' as const,
      priority: 0.4,
      alternates: {
        languages: {
          en: `${baseUrl}/en/legal/${slug}`,
          hi: `${baseUrl}/hi/legal/${slug}`,
          'x-default': `${baseUrl}/en/legal/${slug}`,
        },
      },
    }))
  )

  const legalHubs: MetadataRoute.Sitemap = LOCALES.map((lang) => ({
    url: `${baseUrl}/${lang}/legal`,
    lastModified: new Date('2026-12-13'),
    changeFrequency: 'yearly' as const,
    priority: 0.5,
    alternates: {
      languages: {
        en: `${baseUrl}/en/legal`,
        hi: `${baseUrl}/hi/legal`,
        'x-default': `${baseUrl}/en/legal`,
      },
    },
  }));

  return [
    ...legalHubs,
    {
      url: `${baseUrl}/en`,
      lastModified: new Date('2026-12-13'),
      changeFrequency: 'weekly',
      priority: 1,
      alternates: {
        languages: {
          en: `${baseUrl}/en`,
          hi: `${baseUrl}/hi`,
          'x-default': `${baseUrl}/en`,
        },
      },
    },
    {
      url: `${baseUrl}/hi`,
      lastModified: new Date('2026-12-13'),
      changeFrequency: 'weekly',
      priority: 1,
      alternates: {
        languages: {
          en: `${baseUrl}/en`,
          hi: `${baseUrl}/hi`,
          'x-default': `${baseUrl}/en`,
        },
      },
    },
    ...legalPages,
  ]
}

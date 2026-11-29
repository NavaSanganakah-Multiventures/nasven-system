export const dynamic = "force-static";
import { MetadataRoute } from 'next'
import { SITE_URL } from '@/lib/site'
import { LEGAL_SLUGS } from '@/lib/legal/registry'

const LOCALES = ['en', 'hi'] as const;

export default function sitemap(): MetadataRoute.Sitemap {
  const baseUrl = SITE_URL

  const legalPages: MetadataRoute.Sitemap = LOCALES.flatMap((lang) =>
    LEGAL_SLUGS.map((slug) => ({
      url: `${baseUrl}/${lang}/legal/${slug}`,
      lastModified: new Date(),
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

  return [
    {
      url: `${baseUrl}/en`,
      lastModified: new Date(),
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
      lastModified: new Date(),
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

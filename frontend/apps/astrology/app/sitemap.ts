import type { MetadataRoute } from 'next';
import { getSiteUrl } from '@/lib/seo';
import { ASTROLOGY_TOOLS_CATALOG } from '@/lib/tools-catalog';

export default function sitemap(): MetadataRoute.Sitemap {
  const siteUrl = getSiteUrl();

  const staticRoutes: MetadataRoute.Sitemap = [
    { url: `${siteUrl}/`, changeFrequency: 'daily', priority: 1.0 },
    { url: `${siteUrl}/tools`, changeFrequency: 'weekly', priority: 0.9 },
    { url: `${siteUrl}/consult`, changeFrequency: 'weekly', priority: 0.9 },
    { url: `${siteUrl}/pricing`, changeFrequency: 'weekly', priority: 0.8 },
  ];

  const toolRoutes: MetadataRoute.Sitemap = ASTROLOGY_TOOLS_CATALOG.map((tool) => ({
    url: `${siteUrl}${tool.href}`,
    changeFrequency: 'weekly',
    priority: 0.85,
  }));

  return [...staticRoutes, ...toolRoutes];
}

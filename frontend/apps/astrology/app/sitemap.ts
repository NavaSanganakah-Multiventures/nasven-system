import type { MetadataRoute } from 'next';
import { getSiteUrl } from '@/lib/seo';
import { ASTROLOGY_TOOLS_CATALOG } from '@/lib/tools-catalog';

const LAST_CONTENT_UPDATE = new Date('2026-12-02T00:00:00Z');

export default function sitemap(): MetadataRoute.Sitemap {
  const siteUrl = getSiteUrl();

  const staticRoutes: MetadataRoute.Sitemap = [
    { url: `${siteUrl}/`, lastModified: LAST_CONTENT_UPDATE, changeFrequency: 'daily', priority: 1.0 },
    { url: `${siteUrl}/tools`, lastModified: LAST_CONTENT_UPDATE, changeFrequency: 'weekly', priority: 0.9 },
    { url: `${siteUrl}/consult`, lastModified: LAST_CONTENT_UPDATE, changeFrequency: 'weekly', priority: 0.9 },
    { url: `${siteUrl}/pricing`, lastModified: LAST_CONTENT_UPDATE, changeFrequency: 'weekly', priority: 0.8 },
  ];

  const toolRoutes: MetadataRoute.Sitemap = ASTROLOGY_TOOLS_CATALOG.map((tool) => ({
    url: `${siteUrl}${tool.href}`,
    lastModified: LAST_CONTENT_UPDATE,
    changeFrequency: 'weekly',
    priority: 0.85,
  }));

  return [...staticRoutes, ...toolRoutes];
}

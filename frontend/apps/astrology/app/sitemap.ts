import type { MetadataRoute } from 'next';
import { getIstDateInfo, getSiteUrl } from '@/lib/seo';
import { ASTROLOGY_TOOLS_CATALOG } from '@/lib/tools-catalog';
import { isDailyTool } from '@/lib/tools-seo';

export const dynamic = 'force-dynamic';

export default function sitemap(): MetadataRoute.Sitemap {
  const siteUrl = getSiteUrl();
  const { midnightUtcIso } = getIstDateInfo();
  const dailyLastMod = new Date(midnightUtcIso);

  const staticRoutes: MetadataRoute.Sitemap = [
    { url: `${siteUrl}/`, lastModified: dailyLastMod, changeFrequency: 'daily', priority: 1.0 },
    { url: `${siteUrl}/tools`, changeFrequency: 'weekly', priority: 0.9 },
    { url: `${siteUrl}/consult`, changeFrequency: 'weekly', priority: 0.9 },
    { url: `${siteUrl}/astrologers`, changeFrequency: 'daily', priority: 0.9 },
    { url: `${siteUrl}/pricing`, changeFrequency: 'weekly', priority: 0.8 },
  ];

  // SEO landing routes (server-rendered content pages linking into the tools).
  const seoLandingRoutes: MetadataRoute.Sitemap = [
    { url: `${siteUrl}/free-kundli`, changeFrequency: 'weekly', priority: 0.85 },
    { url: `${siteUrl}/kundli-matching`, changeFrequency: 'weekly', priority: 0.85 },
    { url: `${siteUrl}/dasha-calculator`, changeFrequency: 'weekly', priority: 0.85 },
    { url: `${siteUrl}/aaj-ka-panchang`, lastModified: dailyLastMod, changeFrequency: 'daily', priority: 0.9 },
  ];

  const toolRoutes: MetadataRoute.Sitemap = ASTROLOGY_TOOLS_CATALOG.map((tool) => {
    const slug = tool.href.replace('/tools/', '');
    const daily = isDailyTool(slug);
    return {
      url: `${siteUrl}${tool.href}`,
      ...(daily ? { lastModified: dailyLastMod } : {}),
      changeFrequency: daily ? 'daily' : 'weekly',
      priority: daily ? 0.95 : 0.85,
    };
  });

  return [...staticRoutes, ...seoLandingRoutes, ...toolRoutes];
}

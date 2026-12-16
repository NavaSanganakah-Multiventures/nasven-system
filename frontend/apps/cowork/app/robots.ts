import type { MetadataRoute } from 'next';

// Cowork is an auth-gated workspace — crawlers have no business here.
export default function robots(): MetadataRoute.Robots {
  return {
    rules: [{ userAgent: '*', disallow: '/' }],
  };
}

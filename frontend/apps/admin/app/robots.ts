import type { MetadataRoute } from 'next';

// The admin console must never appear in search results or web archives —
// search engines are told to ignore this entire origin.
export default function robots(): MetadataRoute.Robots {
  return {
    rules: [{ userAgent: '*', disallow: '/' }],
  };
}

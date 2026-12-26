import type { NextConfig } from 'next';

/**
 * Where the core API lives is configuration, never code (Rule 18 §2,
 * astrology pattern). A rewrite target is baked into the build, so
 * NASVEN_API_ORIGIN must be present when `next build` runs; the deploy
 * workflow exports it. Default is the production gateway so a plain local
 * `next dev` also reaches the live API.
 */
function apiOrigin(): string {
  const raw =
    process.env.NASVEN_API_ORIGIN ||
    process.env.INTERNAL_BACKEND_URL ||
    'https://api.nasven.com';
  return raw.replace(/\/+$/, '');
}

const nextConfig: NextConfig = {
  reactStrictMode: true,
  output: 'standalone',
  outputFileTracingRoot: process.cwd(),
  poweredByHeader: false,
  eslint: {
    // Kept explicitly false (Next.js default) so lint errors always fail builds.
    ignoreDuringBuilds: false,
  },
  typescript: {
    ignoreBuildErrors: false,
  },
  transpilePackages: ['motion'],
  images: {
    unoptimized: true,
    remotePatterns: [
      {
        protocol: 'https',
        hostname: 'picsum.photos',
        port: '',
        pathname: '/**',
      },
      {
        protocol: 'https',
        hostname: 'api.nasven.com',
        port: '',
        pathname: '/**',
      },
    ],
  },
  async headers() {
    return [
      {
        // Public pages are ISR'd (revalidate=300) + API sends s-maxage, so
        // let the edge cache them briefly instead of forcing no-store on
        // every HTML response (Phase 2). Dashboard stays no-store below.
        source:
          '/((?!api|_next/static|_next/image|favicon.ico|sitemap.xml|robots.txt|feed.xml).*)',
        headers: [
          { key: 'Cache-Control', value: 'public, max-age=0, s-maxage=300, stale-while-revalidate=86400' },
        ],
      },
      {
        // Rule 23: admin/dashboard routes must never be indexed — and never
        // shared-cached (authenticated, per-user content).
        source: '/dashboard/:path*',
        headers: [
          { key: 'X-Robots-Tag', value: 'noindex, nofollow' },
          { key: 'Cache-Control', value: 'no-store, must-revalidate' },
        ],
      },
      {
        source: '/(.*)',
        headers: [
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'X-Frame-Options', value: 'DENY' },
          { key: 'Content-Security-Policy-Report-Only', value: "default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob: https:; font-src 'self' data:; connect-src 'self' https: wss:; frame-ancestors 'self'; base-uri 'self'; form-action 'self'" },
          { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
          { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=()' },
          { key: 'Strict-Transport-Security', value: 'max-age=31536000; includeSubDomains' },
        ],
      },
    ];
  },
  async rewrites() {
    const origin = apiOrigin();
    return [
      {
        // Single-segment public author profile: /@<username> renders the
        // existing /author/[id] page, whose server fetch already resolves a
        // username via GET /api/v1/vartalekh/authors/:id. Exactly one
        // segment (a non-empty run after `@`, anchored to the end), so it
        // cannot shadow the 3-segment article route
        // /@<username>/<category>/<slug> (app/[username]/[category]/[slug]),
        // and bare `/@` does not match (falls through to 404).
        source: '/@:username',
        destination: '/author/:username',
      },
      {
        source: '/api/v1/:path*',
        destination: `${origin}/api/v1/:path*`,
      },
      {
        // Core vartalekh module serves the XML sitemap / robots text
        // (source Hono routes were /sitemap and /robots under the API base).
        source: '/sitemap.xml',
        destination: `${origin}/api/v1/vartalekh/sitemap`,
      },
      {
        source: '/robots.txt',
        destination: `${origin}/api/v1/vartalekh/robots`,
      },
      {
        // RSS feed served by the core module (frontend rewrite only).
        source: '/feed.xml',
        destination: `${origin}/api/v1/vartalekh/feed`,
      },
    ];
  },
  webpack: (config, { dev }) => {
    // HMR is disabled in AI Studio via DISABLE_HMR env var (astrology keeps
    // this gated block; no other webpack hacks remain).
    if (dev && process.env.DISABLE_HMR === 'true') {
      config.watchOptions = {
        ignored: /.*/,
      };
    }
    return config;
  },
};

export default nextConfig;

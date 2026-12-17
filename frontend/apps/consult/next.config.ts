import type { NextConfig } from 'next';
import path from 'node:path';

/**
 * Where the core API lives is configuration, never code (Rule 18 A2).
 *
 *   VPS / local   INTERNAL_BACKEND_URL=http://127.0.0.1:3000
 *   Worker        NASVEN_API_ORIGIN=https://api.nasven.com
 *
 * A rewrite target is baked into the build at build time, so the value has to
 * be present when `next build` runs. A wrangler `vars` entry alone is too
 * late: it reaches the Worker, not the build. Both deploy paths therefore
 * export it (scripts/frontend/deploy-worker.sh, deploy-frontend.yml).
 *
 * The browser talks to the same-origin /api/v1/astrology/* paths and the
 * rewrite proxies them to the core API - zero CORS, shared cookie SSO with
 * the astrology platform.
 */
function apiOrigin(): string {
  const raw =
    process.env.NASVEN_API_ORIGIN ||
    process.env.INTERNAL_BACKEND_URL ||
    'http://127.0.0.1:3000';
  return raw.replace(/\/+$/, '');
}

const nextConfig: NextConfig = {
  reactStrictMode: true,
  output: 'standalone',
  // Next 16 defaults to Turbopack, whose build roots reject the linked
  // @nasven/ui workspace package outside this app directory. The build
  // script therefore runs `next build --webpack` (webpack has no such root
  // restriction) while standalone output stays app-rooted.

  // Scope file tracing to this app. Without it Next walks the whole monorepo
  // and the trace step alone can outrun a short build timeout.
  outputFileTracingRoot: path.resolve(process.cwd()),

  poweredByHeader: false,
  // Next 16 no longer runs ESLint during `next build`, so there is no
  // eslint config key to set here.
  typescript: {
    ignoreBuildErrors: false,
  },
  images: {
    unoptimized: true,
  },
  async headers() {
    return [
      {
        // Pages must never be served from a stale cache; hashed
        // /_next/static files stay immutable via the _headers asset file.
        source:
          '/((?!api|_next/static|_next/image|favicon.ico|sitemap.xml|robots.txt).*)',
        headers: [
          { key: 'Cache-Control', value: 'no-store, must-revalidate' },
        ],
      },
      {
        // Baseline browser protections.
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
    return [
      {
        source: '/api/v1/:path*',
        destination: `${apiOrigin()}/api/v1/:path*`,
      },
    ];
  },
};

export default nextConfig;

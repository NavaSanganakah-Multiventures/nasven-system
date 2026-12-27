import type { NextConfig } from 'next';
import path from 'node:path';

/**
 * The API origin is configuration, never code (Rule 18 §2).
 *
 *   VPS / local   INTERNAL_BACKEND_URL=http://127.0.0.1:3000
 *   Worker        NASVEN_API_ORIGIN=https://api.nasven.com
 *
 * A rewrite target is baked in at build time, so the value must be present when
 * `next build` runs. Hardcoding 127.0.0.1 is what broke astrology on Workers:
 * a Worker has no loopback server, and Cloudflare answers a bare-IP fetch with
 * the plain-text body `error code: 1003`.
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
  // Scope file tracing to this app; without it Next traces the whole monorepo
  // and the trace step alone can outrun a short build timeout.
  outputFileTracingRoot: path.resolve(process.cwd()),
  eslint: {
    // Kept explicitly false (Next.js default) so lint errors always fail builds.
    ignoreDuringBuilds: false,
  },
  typescript: {
    ignoreBuildErrors: false,
  },
  poweredByHeader: false,
  // @nasven/ui ships TypeScript source (Rule 25 SSOT) — transpile it like app code.
  transpilePackages: ['@nasven/ui'],
  async headers() {
    return [
      {
        source: '/((?!api|_next/static|_next/image|favicon.ico).*)',
        headers: [{ key: 'Cache-Control', value: 'no-store, must-revalidate' }],
      },
      {
        source: '/(.*)',
        headers: [
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'X-Frame-Options', value: 'DENY' },
          { key: 'Content-Security-Policy-Report-Only', value: "default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob: https:; font-src 'self' data:; connect-src 'self' https: wss:; frame-ancestors 'self'; base-uri 'self'; form-action 'self'" },
          { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=()' },
          { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
          { key: 'Strict-Transport-Security', value: 'max-age=31536000; includeSubDomains' },
        ],
      },
    ];
  },
  // Proxy API calls to the Core API Gateway so the admin console talks
  // same-origin (no CORS). Same VPS behaviour as before: the fallback is still
  // 127.0.0.1:3000; on a Worker the origin comes from NASVEN_API_ORIGIN.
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


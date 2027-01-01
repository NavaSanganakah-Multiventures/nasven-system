import type { NextConfig } from 'next';
import path from 'node:path';

const nextConfig: NextConfig = {
  reactStrictMode: true,
  output: 'standalone',

  // Scope file tracing to this app. Without it Next walks the whole monorepo and
  // the trace step alone can outrun a short build timeout — the same two-line fix
  // lms, portal, admin and yagya-ashram each needed.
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
          { key: 'Content-Security-Policy-Report-Only', value: "default-src 'self'; script-src 'self' 'unsafe-inline' https://challenges.cloudflare.com; frame-src 'self' https://challenges.cloudflare.com; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob: https:; font-src 'self' data:; connect-src 'self' https: wss:; frame-ancestors 'self'; base-uri 'self'; form-action 'self'" },
          { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=()' },
          { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
          { key: 'Strict-Transport-Security', value: 'max-age=31536000; includeSubDomains' },
        ],
      },
    ];
  },

  // No rewrites to the core API. This app talks to https://api.nasven.com
  // directly, over HTTPS, from the browser and from server components alike.
  // A local rewrite would work on the VPS and mean nothing on Workers, which is
  // exactly the kind of runtime difference Rule 18 exists to keep out of here.
};

export default nextConfig;

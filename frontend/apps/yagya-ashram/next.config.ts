import type { NextConfig } from 'next';
import path from 'node:path';

const nextConfig: NextConfig = {
  reactStrictMode: true,
  // Baseline security headers (audit 2026-12-13: this app previously sent
  // none). Matches the account/admin pattern.
  poweredByHeader: false,
  eslint: {
    // Kept explicitly false (Next.js 15 default) so lint errors always fail builds.
    ignoreDuringBuilds: false,
  },
  typescript: {
    ignoreBuildErrors: false,
  },
  async headers() {
    return [
      {
        source: '/(.*)',
        headers: [
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'X-Frame-Options', value: 'DENY' },
          { key: 'Content-Security-Policy-Report-Only', value: "default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob: https:; font-src 'self' data:; connect-src 'self' https: wss:; frame-ancestors 'self'; base-uri 'self'; form-action 'self'" },
          { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=(), payment=()' },
          { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
          { key: 'Strict-Transport-Security', value: 'max-age=31536000; includeSubDomains' },
        ],
      },
    ];
  },
  // @nasven/ui ships TypeScript source (Rule 25 SSOT) — transpile it like app code.
  transpilePackages: ['@nasven/ui'],
  // Standalone output is what OpenNext packages into a Worker (Rule 18 keeps the
  // same code deployable to the VPS too).
  output: 'standalone',
  // Scope file tracing to this app. Without it Next traces the whole monorepo,
  // which makes the trace step alone outrun a short build timeout.
  outputFileTracingRoot: path.resolve(process.cwd()),
};

export default nextConfig;

import type { NextConfig } from 'next';
import path from 'node:path';

const nextConfig: NextConfig = {
  reactStrictMode: true,
  // Baseline security headers (audit 2026-12-13: this app previously sent
  // none). Matches the account/admin pattern.
  poweredByHeader: false,
  async headers() {
    return [
      {
        source: '/(.*)',
        headers: [
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'X-Frame-Options', value: 'DENY' },
          { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
          { key: 'Strict-Transport-Security', value: 'max-age=31536000; includeSubDomains' },
        ],
      },
    ];
  },
  // Standalone output is what OpenNext packages into a Worker (Rule 18 keeps the
  // same code deployable to the VPS too).
  output: 'standalone',
  // Scope file tracing to this app. Without it Next traces the whole monorepo,
  // which makes the trace step alone outrun a short build timeout.
  outputFileTracingRoot: path.resolve(process.cwd()),
};

export default nextConfig;

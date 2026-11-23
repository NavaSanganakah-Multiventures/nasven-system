import type { NextConfig } from 'next';
import path from 'node:path';

// Rule 02 (security) — sent on every response from the Node server.
// CSP is Report-Only on purpose: it cannot break the site while we collect
// violations. Flip it to enforcing only after a clean report.
const securityHeaders = [
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  { key: 'X-Frame-Options', value: 'SAMEORIGIN' },
  { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
  {
    key: 'Permissions-Policy',
    value: 'camera=(), microphone=(), geolocation=(), payment=()',
  },
  // HSTS is deliberately NOT set here: Caddy already sends
  // "max-age=31536000; includeSubDomains; preload" for every panel-managed
  // domain. A second, weaker copy from the app would only create drift.
  // 'unsafe-inline' is required by Next.js inline hydration bootstrapping;
  // moving to a nonce-based CSP is a separate, larger change.
  {
    key: 'Content-Security-Policy-Report-Only',
    value: [
      "default-src 'self'",
      "script-src 'self' 'unsafe-inline'",
      "style-src 'self' 'unsafe-inline'",
      "img-src 'self' data: https://picsum.photos",
      "font-src 'self' data:",
      "connect-src 'self' https://api.nasven.com https://*.nasven.com",
      "frame-ancestors 'self'",
      "base-uri 'self'",
      "form-action 'self'",
    ].join('; '),
  },
];

const nextConfig: NextConfig = {
  // Static export: the site is served from Cloudflare Workers as plain files.
  // There are no API routes and no server components that need a Node runtime.
  output: 'export',
  // Keep the export app-rooted inside the monorepo.
  outputFileTracingRoot: path.resolve(process.cwd()),
  reactStrictMode: true,
  poweredByHeader: false,
  compress: true,
  typescript: {
    ignoreBuildErrors: false,
  },
  images: {
    unoptimized: true,
    remotePatterns: [
      {
        protocol: 'https',
        hostname: 'picsum.photos',
        port: '',
        pathname: '/**',
      },
    ],
  },
  transpilePackages: ['motion'],
};

// `headers()` is silently dropped by `output: 'export'`, so the same list is
// sent by the Worker instead — see infrastructure/cloudflare/static-site.mjs.
// Exported here so the two cannot drift apart unnoticed.
export { securityHeaders };

export default nextConfig;

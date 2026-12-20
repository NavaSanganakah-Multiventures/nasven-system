import type { NextConfig } from 'next';
import path from 'node:path';

// Rule 02 (security) — sent on every response by the Worker (next.config headers).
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
  // Deployed as a Cloudflare Worker (OpenNext), same as nasven-site. The
  // previous static-export mode cannot be packaged by the adapter (and left
  // this app outside the push-deploy matrix entirely); standalone output also
  // makes headers() below actually apply — export mode silently dropped them.
  output: 'standalone',
  // Keep the standalone export app-rooted so OpenNext/Cloudflare finds
  // `.next/standalone/.next/server/pages-manifest.json` at the default path.
  // The build runs with webpack (`next build --webpack`) because Turbopack
  // requires a monorepo root to resolve the symlinked `@nasven/ui` workspace
  // package, which would nest the standalone output under apps/<app>/.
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
  transpilePackages: ['motion', '@nasven/ui'],
  async headers() {
    return [{ source: '/(.*)', headers: securityHeaders }];
  },
  // Canonical host is www (see lib/site.ts DEFAULT_SITE_URL); the apex
  // redirects there. Both hosts are custom domains on this Worker.
  async redirects() {
    return [
      {
        source: '/:path*',
        has: [{ type: 'host', value: 'navasanganakah.com' }],
        destination: 'https://www.navasanganakah.com/:path*',
        permanent: true,
      },
    ];
  },
};

export default nextConfig;

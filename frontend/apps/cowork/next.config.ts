import type { NextConfig } from 'next';

/**
 * Where the core API lives is configuration, never code (Rule 18 §2).
 *
 *   VPS / local   INTERNAL_BACKEND_URL=http://127.0.0.1:3000
 *   Worker        NASVEN_API_ORIGIN=https://api.nasven.com
 *
 * A rewrite target is baked into the build at build time, so the value has to be
 * present when `next build` runs. A wrangler `vars` entry alone is too late: it
 * reaches the Worker, not the build. Both deploy paths therefore export it
 * (scripts/frontend/deploy-worker.sh, .github/workflows/deploy-frontend.yml).
 *
 * Before this, the fallback `http://127.0.0.1:3000` shipped to the Worker, where
 * there is no loopback server. Cloudflare answered the bare-IP fetch with the
 * plain-text body `error code: 1003`, and every /api/v1 call died on it.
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
  outputFileTracingRoot: process.cwd(),
  poweredByHeader: false,
  compress: true,
  // @nasven/ui ships TypeScript source (Rule 25 SSOT) — transpile it like app code.
  transpilePackages: ['@nasven/ui'],
  experimental: {
    optimizePackageImports: ['lucide-react'],
  },
  eslint: {
    // Kept explicitly false (Next.js default) so lint errors always fail builds.
    ignoreDuringBuilds: false,
  },
  typescript: {
    ignoreBuildErrors: false,
  },
  images: {
    unoptimized: true,
  },
  async headers() {
    return [
      {
        // Pages must never be served from a stale cache. A cached HTML copy
        // keeps pointing at JS bundles from an older deployment, so a fix that
        // is already live could appear not to work (the old bundle's auth gate
        // kept redirecting to /login). Hashed /_next/static files stay
        // immutable, so only the document itself is revalidated.
        // sitemap/robots and generated images are not HTML documents.
        source:
          '/((?!api|_next/static|_next/image|favicon.ico|icon.svg|apple-icon|opengraph-image|twitter-image|sitemap.xml|robots.txt).*)',
        headers: [
          { key: 'Cache-Control', value: 'no-store, must-revalidate' },
        ],
      },
      {
        // Baseline browser protections. There was no CSP/frame/referrer policy
        // at all, so the login pages could be framed and MIME-sniffed.
        source: '/(.*)',
        headers: [
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'X-Frame-Options', value: 'DENY' },
          { key: 'Content-Security-Policy-Report-Only', value: "default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob: https:; font-src 'self' data:; connect-src 'self' https: wss:; frame-ancestors 'self'; base-uri 'self'; form-action 'self'; object-src 'none'" },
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
  // Cowork is its own app + domain now (cowork.nasven.com); old links to
  // the former /cowork page inside this app land on the chat home.
  async redirects() {
    return [
      { source: '/cowork', destination: 'https://cowork.nasven.com/', permanent: true },
      { source: '/cowork/:path*', destination: 'https://cowork.nasven.com/', permanent: true },
    ];
  },
  webpack: (config, { dev }) => {
    // HMR is disabled in AI Studio via DISABLE_HMR env var.
    if (dev && process.env.DISABLE_HMR === 'true') {
      config.watchOptions = {
        ignored: /.*/,
      };
    }
    return config;
  },
};

export default nextConfig;

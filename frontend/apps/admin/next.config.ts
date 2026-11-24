import type { NextConfig } from 'next';
import path from 'node:path';

const nextConfig: NextConfig = {
  reactStrictMode: true,
  output: 'standalone',
  // Scope file tracing to this app; without it Next traces the whole monorepo
  // and the trace step alone can outrun a short build timeout.
  outputFileTracingRoot: path.resolve(process.cwd()),
  eslint: {
    ignoreDuringBuilds: true,
  },
  typescript: {
    ignoreBuildErrors: false,
  },
  // Proxy API calls to the Core API Gateway on the same VPS (127.0.0.1:3000)
  // so the admin console talks same-origin (no CORS, works behind Caddy).
  async rewrites() {
    return [
      {
        source: '/api/v1/:path*',
        destination: 'http://127.0.0.1:3000/api/v1/:path*',
      },
    ];
  },
};

export default nextConfig;


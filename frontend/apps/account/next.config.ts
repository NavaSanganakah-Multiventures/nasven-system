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
    ignoreDuringBuilds: true,
  },
  typescript: {
    ignoreBuildErrors: false,
  },

  // No rewrites to the core API. This app talks to https://api.nasven.com
  // directly, over HTTPS, from the browser and from server components alike.
  // A local rewrite would work on the VPS and mean nothing on Workers, which is
  // exactly the kind of runtime difference Rule 18 exists to keep out of here.
};

export default nextConfig;

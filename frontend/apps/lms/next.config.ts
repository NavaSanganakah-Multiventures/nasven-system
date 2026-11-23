import type {NextConfig} from 'next';
import path from 'node:path';

const isExport = process.env.OUTPUT_MODE === 'export' || process.env.CF_PAGES === '1';

const nextConfig: NextConfig = {
  reactStrictMode: true,
  eslint: {
    ignoreDuringBuilds: true,
  },
  typescript: {
    ignoreBuildErrors: false,
  },
  // Friendly aliases: both /plan and /plans open the plans page.
  async redirects() {
    return [
      {
        source: '/plan',
        destination: '/plans',
        permanent: true,
      },
    ];
  },
  // Allow access to remote image placeholder and unoptimize for static export.
  images: {
    unoptimized: true,
    remotePatterns: [
      {
        protocol: 'https',
        hostname: 'picsum.photos',
        port: '',
        pathname: '/**',
      },
      {
        protocol: 'https',
        hostname: 'images.unsplash.com',
        port: '',
        pathname: '/**',
      },
    ],
  },
  output: isExport ? 'export' : 'standalone',
  // Scope Next's file tracing to this app. Without it Next traces the whole
  // monorepo, and the trace step alone ran past five minutes on a 828 MB
  // node_modules — long enough to be killed mid-build, which surfaces as a
  // confusing 'outputFileTracingRoot' or missing .next/standalone error.
  outputFileTracingRoot: path.resolve(process.cwd()),
  transpilePackages: ['motion'],
  webpack: (config, {dev}) => {
    // HMR is disabled in AI Studio via DISABLE_HMR env var.
    // Do not modify—file watching is disabled to prevent flickering during agent edits.
    if (dev && process.env.DISABLE_HMR === 'true') {
      config.watchOptions = {
        ignored: /.*/,
      };
    }
    return config;
  },
};

export default nextConfig;

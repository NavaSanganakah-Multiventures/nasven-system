import type { NextConfig } from 'next';
import path from 'node:path';

const nextConfig: NextConfig = {
  reactStrictMode: true,
  // Standalone output is what OpenNext packages into a Worker (Rule 18 keeps the
  // same code deployable to the VPS too).
  output: 'standalone',
  // Scope file tracing to this app. Without it Next traces the whole monorepo,
  // which makes the trace step alone outrun a short build timeout.
  outputFileTracingRoot: path.resolve(process.cwd()),
};

export default nextConfig;

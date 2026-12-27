import fs from 'node:fs';
import path from 'node:path';
import type { NextConfig } from 'next';
import { createMDX } from 'fumadocs-mdx/next';

/**
 * NASVEN Docs portal (Shell C, Rule 25). Content source is the repo-canonical
 * backend/docs/*.md — never hand-copy docs into this app.
 *
 * Why the sync below: fumadocs-mdx's macro plugin only compiles modules
 * inside the project root, and backend/docs lives outside this app. So at
 * config load (every build/dev path, including OpenNext deploys) we mirror
 * backend/docs/*.md into ./content/docs (gitignored, generated — never edit
 * the copy; edit backend/docs). lib/source.ts defines the collection there.
 */
const srcDir = path.resolve(process.cwd(), '../../../backend/docs');
const destDir = path.resolve(process.cwd(), 'content/docs');
fs.rmSync(destDir, { recursive: true, force: true });
fs.mkdirSync(destDir, { recursive: true });
for (const file of fs.readdirSync(srcDir)) {
  if (file.endsWith('.md')) {
    fs.copyFileSync(path.join(srcDir, file), path.join(destDir, file));
  }
}

const nextConfig: NextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  // Monorepo: repo-root lockfile exists above this app; pin tracing to the app.
  outputFileTracingRoot: process.cwd(),
  images: { unoptimized: true },
  async headers() {
    return [
      {
        // Baseline browser protections matching the other NASVEN Next.js apps.
        // CSP stays Report-Only until live violation reports are reviewed.
        source: '/(.*)',
        headers: [
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'X-Frame-Options', value: 'DENY' },
          {
            key: 'Content-Security-Policy-Report-Only',
            value:
              "default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob: https:; font-src 'self' data:; connect-src 'self' https: wss:; frame-ancestors 'self'; base-uri 'self'; form-action 'self'; object-src 'none'",
          },
          { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
          { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=(), payment=()' },
          { key: 'Strict-Transport-Security', value: 'max-age=31536000; includeSubDomains' },
        ],
      },
    ];
  },
};

export default createMDX()(nextConfig);

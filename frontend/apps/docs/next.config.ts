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
};

export default createMDX()(nextConfig);

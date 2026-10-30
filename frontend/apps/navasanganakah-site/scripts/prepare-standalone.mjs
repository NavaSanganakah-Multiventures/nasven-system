/**
 * Copies the files that the Next.js standalone server needs but that
 * `next build` does not copy into `.next/standalone` itself:
 *
 * - `public/` (fonts, images, etc.)
 * - `.next/static/` (client JS/CSS chunks)
 *
 * This runs automatically as part of `npm run build`, so a plain
 * `npm run build && npm start` works on a VPS.
 */
import { access, cp } from 'node:fs/promises';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const root = process.cwd();
const standaloneDir = path.join(root, '.next', 'standalone');
const staticDir = path.join(root, '.next', 'static');
const publicDir = path.join(root, 'public');

async function exists(target) {
  try {
    await access(target);
    return true;
  } catch {
    return false;
  }
}

export async function copyStandaloneAssets() {
  if (!(await exists(path.join(standaloneDir, 'server.js')))) {
    throw new Error(
      '.next/standalone/server.js not found. Make sure next.config.ts has ' +
        '`output: "standalone"` and run `next build` first.',
    );
  }

  if (await exists(staticDir)) {
    await cp(staticDir, path.join(standaloneDir, '.next', 'static'), {
      recursive: true,
      force: true,
    });
    console.log('[standalone] Copied .next/static -> .next/standalone/.next/static');
  }

  if (await exists(publicDir)) {
    await cp(publicDir, path.join(standaloneDir, 'public'), {
      recursive: true,
      force: true,
    });
    console.log('[standalone] Copied public -> .next/standalone/public');
  }
}

const invokedDirectly =
  process.argv[1] !== undefined &&
  import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href;

if (invokedDirectly) {
  try {
    await copyStandaloneAssets();
  } catch (error) {
    console.error(`\n[standalone] ${error instanceof Error ? error.message : error}\n`);
    process.exit(1);
  }
}

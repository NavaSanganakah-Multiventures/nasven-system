/**
 * Copies the files that the Next.js standalone server needs but that
 * `next build` does not copy into `.next/standalone` itself:
 *
 * - `public/` (fonts, images, etc.)
 * - `.next/static/` (client JS/CSS chunks)
 *
 * With a monorepo tracing root (needed so Turbopack can resolve `@nasven/ui`
 * tokens from the shared workspace), Next places the server at
 * `.next/standalone/apps/<app>/server.js` instead of the top level. This
 * script locates the emitted server.js dynamically and copies assets beside it.
 *
 * This runs automatically as part of `npm run build`, so a plain
 * `npm run build && npm start` works on a VPS.
 */
import { access, cp, readdir } from 'node:fs/promises';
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

async function findStandaloneServer(dir, depth = 0) {
  if (depth > 6) return null;
  if (await exists(path.join(dir, 'server.js'))) {
    return path.join(dir, 'server.js');
  }
  let entries = [];
  try {
    entries = await readdir(dir, { withFileTypes: true });
  } catch {
    return null;
  }
  for (const entry of entries) {
    if (!entry.isDirectory() || entry.name === 'node_modules' || entry.name === '.next') {
      continue;
    }
    const found = await findStandaloneServer(path.join(dir, entry.name), depth + 1);
    if (found) return found;
  }
  return null;
}

export async function copyStandaloneAssets() {
  if (!(await exists(standaloneDir))) {
    console.log('[standalone] No .next/standalone directory — nothing to copy.');
    return;
  }

  const serverFile = await findStandaloneServer(standaloneDir);
  if (!serverFile) {
    throw new Error(
      '.next/standalone/**/server.js not found. Make sure next.config.ts has ' +
        '`output: "standalone"` and run `next build` first.',
    );
  }
  const standaloneRoot = path.dirname(serverFile);

  if (await exists(staticDir)) {
    await cp(staticDir, path.join(standaloneRoot, '.next', 'static'), {
      recursive: true,
      force: true,
    });
    console.log(
      `[standalone] Copied .next/static -> ${path.relative(root, path.join(standaloneRoot, '.next', 'static'))}`,
    );
  }

  if (await exists(publicDir)) {
    await cp(publicDir, path.join(standaloneRoot, 'public'), {
      recursive: true,
      force: true,
    });
    console.log(
      `[standalone] Copied public -> ${path.relative(root, path.join(standaloneRoot, 'public'))}`,
    );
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

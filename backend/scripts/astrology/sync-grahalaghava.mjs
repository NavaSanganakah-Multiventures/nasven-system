#!/usr/bin/env node
/**
 * Pulls the pure Graha Laghava (Khemraj 1925) engine from the canonical repository
 * NavaSanganakah-Multiventures/nasven-astrology at build time / in GitHub Actions.
 *
 * Zero engine code is duplicated inside nasven-system Git:
 *   - Pulls pinned commit tarball via HTTPS (no Git token needed for public repo).
 *   - Copies ONLY `src/` and `package.json` into an isolated staging directory
 *     (never mixes Drik or other tradition folders into the Graha Laghava engine).
 *   - Verifies `src/api/khemraj.mjs` imports cleanly and runs a Shaka 1948 ayanamsha check.
 *   - Swaps into targetDir atomically with rollback on failure.
 *
 * Usage:
 *   node backend/scripts/astrology/sync-grahalaghava.mjs --target shared/astrology-engines/grahalaghava
 *   node backend/scripts/astrology/sync-grahalaghava.mjs --target <dir> --ref <sha>
 */
import { execFileSync } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const REPO = 'NavaSanganakah-Multiventures/nasven-astrology';
const DEFAULT_REF = '94c57de9a0f3f800d48ffa67a7128a56a08a7919';
const MAX_TARBALL_BYTES = 15 * 1024 * 1024;
const REQUIRED_EXPORTS = [
  'calculateAyanamshaKhemraj',
  'sourceDayKhemraj',
  'ishtaDayKhemraj',
  'sourceCountDayKhemraj',
];

function parseArg(args, flag, fallback) {
  const idx = args.indexOf(flag);
  if (idx === -1) return fallback;
  return args[idx + 1] ?? fallback;
}

function replaceDirAtomically(stagingDir, targetDir) {
  const backupDir = `${targetDir}.prev-${process.pid}`;
  let movedOld = false;
  rmSync(backupDir, { recursive: true, force: true });
  try {
    renameSync(targetDir, backupDir);
    movedOld = true;
  } catch (err) {
    if (err && err.code !== 'ENOENT') throw err;
  }
  try {
    renameSync(stagingDir, targetDir);
  } catch (err) {
    if (movedOld) renameSync(backupDir, targetDir);
    throw err;
  }
  if (movedOld) rmSync(backupDir, { recursive: true, force: true });
}

async function main() {
  const args = process.argv.slice(2);
  const target = parseArg(args, '--target', 'shared/astrology-engines/grahalaghava');
  const ref = parseArg(args, '--ref', process.env.NASVEN_ASTROLOGY_REF || DEFAULT_REF);

  if (!/^[a-zA-Z0-9._/-]+$/.test(ref) || ref.includes('..')) {
    throw new Error(`Invalid git ref: ${ref}`);
  }

  const targetDir = resolve(target);
  const workDir = `${targetDir}.work-${process.pid}`;
  const extractDir = join(workDir, 'extract');
  const stagingDir = join(workDir, 'stage');

  rmSync(workDir, { recursive: true, force: true });
  mkdirSync(extractDir, { recursive: true });
  mkdirSync(stagingDir, { recursive: true });

  try {
    const url = `https://codeload.github.com/${REPO}/tar.gz/${ref}`;
    const res = await fetch(url, { signal: AbortSignal.timeout(45_000) });
    if (!res.ok) throw new Error(`HTTP ${res.status} downloading ${url}`);
    const tarBuf = Buffer.from(await res.arrayBuffer());
    if (tarBuf.length < 2 || tarBuf[0] !== 0x1f || tarBuf[1] !== 0x8b) {
      throw new Error('Upstream response is not a valid gzip tarball');
    }
    if (tarBuf.length > MAX_TARBALL_BYTES) {
      throw new Error(`Upstream tarball exceeds ${MAX_TARBALL_BYTES} bytes limit`);
    }

    execFileSync('tar', ['-xzf', '-', '-C', extractDir, '--strip-components=1'], {
      input: tarBuf,
      stdio: ['pipe', 'pipe', 'pipe'],
      maxBuffer: MAX_TARBALL_BYTES,
    });

    const srcFrom = join(extractDir, 'src');
    const pkgFrom = join(extractDir, 'package.json');
    if (!existsSync(join(srcFrom, 'api', 'khemraj.mjs')) || !existsSync(pkgFrom)) {
      throw new Error('Upstream archive missing src/api/khemraj.mjs or package.json');
    }

    cpSync(srcFrom, join(stagingDir, 'src'), { recursive: true });
    cpSync(pkgFrom, join(stagingDir, 'package.json'));

    const entryUrl = pathToFileURL(join(stagingDir, 'src', 'api', 'khemraj.mjs')).href;
    const mod = await import(entryUrl);
    for (const exportName of REQUIRED_EXPORTS) {
      if (typeof mod[exportName] !== 'function') {
        throw new Error(`Expected export '${exportName}' missing from src/api/khemraj.mjs`);
      }
    }
    const ayan = mod.calculateAyanamshaKhemraj({ shaka: 1948 });
    if (!ayan || typeof ayan !== 'object') {
      throw new Error('Smoke check failed: calculateAyanamshaKhemraj({ shaka: 1948 }) returned invalid output');
    }

    const meta = {
      repository: REPO,
      ref,
      tradition: 'grahalaghava',
      entry: 'src/api/khemraj.mjs',
      synced_at: new Date().toISOString(),
    };
    writeFileSync(join(stagingDir, 'sync-meta.json'), `${JSON.stringify(meta, null, 2)}\n`, 'utf8');

    mkdirSync(dirname(targetDir), { recursive: true });
    replaceDirAtomically(stagingDir, targetDir);
    console.log(`[sync-grahalaghava] Synced pure Graha Laghava engine from ${ref.slice(0, 12)} -> ${target}`);
  } finally {
    rmSync(workDir, { recursive: true, force: true });
  }
}

if (process.argv[1] && resolve(process.argv[1]) === __filename) {
  main().catch((err) => {
    console.error(`[sync-grahalaghava] ERROR: ${err.message}`);
    process.exit(1);
  });
}

#!/usr/bin/env node
/**
 * Syncs verified Drik data-pack files from the canonical public repository
 * NavaSanganakah-Multiventures/nasven-astrology into a local target directory.
 *
 * Security & atomicity guarantees:
 *   - Default ref is pinned to an immutable commit SHA (never unpinned branch silently).
 *   - Every file path is validated against traversal (no "..", leading "/", or "\\").
 *   - Every downloaded file is verified for exact byte length and SHA-256 inside an
 *     isolated staging directory; targetDir is swapped ONLY after all files succeed
 *     so a partial failure never leaves a mixed-version pack.
 *
 * Usage:
 *   node backend/scripts/astrology/sync-nasven-astrology.mjs --target shared/astrology-data/drik
 *   node backend/scripts/astrology/sync-nasven-astrology.mjs --target flutter/astrology-offline/assets/data --ref <sha>
 */
import { createHash } from 'node:crypto';
import { mkdirSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const REPO = 'NavaSanganakah-Multiventures/nasven-astrology';
const DEFAULT_REF = '94c57de9a0f3f800d48ffa67a7128a56a08a7919';

export function isSafeRelativePath(relPath) {
  if (!relPath || typeof relPath !== 'string') return false;
  if (relPath.startsWith('/') || relPath.includes('\\') || relPath.includes('\0')) return false;
  const parts = relPath.split('/');
  return parts.every((p) => p.length > 0 && p !== '.' && p !== '..');
}

function sha256(buf) {
  return createHash('sha256').update(buf).digest('hex');
}

function parseArg(args, flag, fallback) {
  const idx = args.indexOf(flag);
  if (idx === -1) return fallback;
  return args[idx + 1] ?? fallback;
}

async function fetchBuffer(url) {
  const res = await fetch(url, { signal: AbortSignal.timeout(30_000) });
  if (!res.ok) {
    throw new Error(`HTTP ${res.status} fetching ${url}`);
  }
  return Buffer.from(await res.arrayBuffer());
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
    if (movedOld) {
      renameSync(backupDir, targetDir);
    }
    throw err;
  }
  if (movedOld) {
    rmSync(backupDir, { recursive: true, force: true });
  }
}

async function main() {
  const args = process.argv.slice(2);
  const target = parseArg(args, '--target', 'shared/astrology-data/drik');
  const ref = parseArg(args, '--ref', process.env.NASVEN_ASTROLOGY_REF || DEFAULT_REF);
  const tradition = parseArg(args, '--tradition', 'drik');

  if (!/^[a-zA-Z0-9._/-]+$/.test(ref) || ref.includes('..')) {
    throw new Error(`Invalid git ref: ${ref}`);
  }
  if (tradition !== 'drik') {
    throw new Error(`Unsupported tradition pack: ${tradition}`);
  }

  const baseRaw = `https://raw.githubusercontent.com/${REPO}/${ref}`;
  const manifestBuf = await fetchBuffer(`${baseRaw}/manifest.json`);
  const manifest = JSON.parse(manifestBuf.toString('utf8'));
  const entry = manifest?.traditions?.[tradition];
  if (!entry || !Array.isArray(entry.files) || entry.files.length === 0) {
    throw new Error(`Manifest missing non-empty tradition '${tradition}'`);
  }

  const dataPrefix = `${entry.data_dir}/`;
  const targetDir = resolve(target);
  const stagingDir = `${targetDir}.staging-${process.pid}`;
  mkdirSync(dirname(targetDir), { recursive: true });
  rmSync(stagingDir, { recursive: true, force: true });
  mkdirSync(stagingDir, { recursive: true });

  try {
    const syncedFiles = [];
    for (const f of entry.files) {
      if (!isSafeRelativePath(f.path) || !f.path.startsWith(dataPrefix)) {
        throw new Error(`Unsafe or unexpected pack path: ${f.path}`);
      }
      const relInside = f.path.slice(dataPrefix.length);
      if (!isSafeRelativePath(relInside)) {
        throw new Error(`Unsafe relative output path: ${relInside}`);
      }
      if (!/^[0-9a-f]{64}$/.test(f.sha256) || !Number.isInteger(f.bytes) || f.bytes < 0) {
        throw new Error(`Invalid manifest metadata for ${f.path}`);
      }
      const fileBuf = await fetchBuffer(`${baseRaw}/${f.path}`);
      if (fileBuf.length !== f.bytes) {
        throw new Error(`Byte length mismatch for ${f.path}: got ${fileBuf.length}, expected ${f.bytes}`);
      }
      const digest = sha256(fileBuf);
      if (digest !== f.sha256) {
        throw new Error(`SHA-256 mismatch for ${f.path}: got ${digest}, expected ${f.sha256}`);
      }
      const stagedDest = resolve(stagingDir, relInside);
      if (!stagedDest.startsWith(stagingDir + sep)) {
        throw new Error(`Resolved staging path escapes staging directory: ${relInside}`);
      }
      mkdirSync(dirname(stagedDest), { recursive: true });
      writeFileSync(stagedDest, fileBuf);
      syncedFiles.push({ path: relInside, bytes: f.bytes, sha256: f.sha256 });
    }

    const localManifest = {
      schema_version: manifest.schema_version,
      repository: manifest.repository || REPO,
      ref,
      pack_version: manifest.pack_version,
      tradition,
      files: syncedFiles,
    };
    writeFileSync(join(stagingDir, 'manifest.json'), `${JSON.stringify(localManifest, null, 2)}\n`, 'utf8');
    replaceDirAtomically(stagingDir, targetDir);

    console.log(`[sync-nasven-astrology] Atomically synced ${syncedFiles.length} verified ${tradition} file(s) (${localManifest.pack_version}) from ${ref.slice(0, 12)} -> ${target}`);
  } catch (err) {
    rmSync(stagingDir, { recursive: true, force: true });
    throw err;
  }
}

if (process.argv[1] && resolve(process.argv[1]) === __filename) {
  main().catch((err) => {
    console.error(`[sync-nasven-astrology] ERROR: ${err.message}`);
    process.exit(1);
  });
}

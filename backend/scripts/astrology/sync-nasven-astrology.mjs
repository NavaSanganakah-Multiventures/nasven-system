#!/usr/bin/env node
/**
 * Syncs verified Drik data-pack files from the canonical public repository
 * NavaSanganakah-Multiventures/nasven-astrology into a local target directory.
 *
 * Security & integrity guarantees:
 *   - Default ref is pinned to an immutable commit SHA (never unpinned branch silently).
 *   - Every file path is validated against traversal (no "..", leading "/", or "\\").
 *   - Every downloaded file is verified for exact byte length and SHA-256 before moving into place.
 *
 * Usage:
 *   node backend/scripts/astrology/sync-nasven-astrology.mjs --target shared/astrology-data/drik
 *   node backend/scripts/astrology/sync-nasven-astrology.mjs --target flutter/astrology-offline/assets/data --ref <sha>
 */
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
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

function atomicWrite(dest, buf) {
  mkdirSync(dirname(dest), { recursive: true });
  const tmp = `${dest}.tmp-${process.pid}`;
  writeFileSync(tmp, buf);
  renameSync(tmp, dest);
}

async function main() {
  const args = process.argv.slice(2);
  const target = parseArg(args, '--target', 'shared/astrology-data/drik');
  const ref = parseArg(args, '--ref', process.env.NASVEN_ASTROLOGY_REF || DEFAULT_REF);
  const tradition = parseArg(args, '--tradition', 'drik');

  if (!/^[a-zA-Z0-9._/-]+$/.test(ref) || ref.includes('..')) {
    throw new Error(`Invalid git ref: ${ref}`);
  }
  if (!['drik'].includes(tradition)) {
    throw new Error(`Unsupported tradition pack: ${tradition}`);
  }

  const baseRaw = `https://raw.githubusercontent.com/${REPO}/${ref}`;
  const manifestUrl = `${baseRaw}/manifest.json`;
  const manifestBuf = await fetchBuffer(manifestUrl);
  const manifest = JSON.parse(manifestBuf.toString('utf8'));
  const entry = manifest?.traditions?.[tradition];
  if (!entry || !Array.isArray(entry.files) || entry.files.length === 0) {
    throw new Error(`Manifest missing non-empty tradition '${tradition}'`);
  }

  const dataPrefix = `${entry.data_dir}/`;
  const targetDir = resolve(target);
  mkdirSync(targetDir, { recursive: true });

  const syncedFiles = [];
  for (const f of entry.files) {
    if (!isSafeRelativePath(f.path) || !f.path.startsWith(dataPrefix)) {
      throw new Error(`Unsafe or unexpected pack path: ${f.path}`);
    }
    const relInside = f.path.slice(dataPrefix.length);
    if (!isSafeRelativePath(relInside)) {
      throw new Error(`Unsafe relative output path: ${relInside}`);
    }
    const fileBuf = await fetchBuffer(`${baseRaw}/${f.path}`);
    if (fileBuf.length !== f.bytes) {
      throw new Error(`Byte length mismatch for ${f.path}: got ${fileBuf.length}, expected ${f.bytes}`);
    }
    const digest = sha256(fileBuf);
    if (digest !== f.sha256) {
      throw new Error(`SHA-256 mismatch for ${f.path}: got ${digest}, expected ${f.sha256}`);
    }
    atomicWrite(join(targetDir, relInside), fileBuf);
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
  const outManifest = join(targetDir, 'manifest.json');
  const tmpManifest = `${outManifest}.tmp-${process.pid}`;
  if (existsSync(tmpManifest)) rmSync(tmpManifest, { force: true });
  writeFileSync(tmpManifest, `${JSON.stringify(localManifest, null, 2)}\n`, 'utf8');
  renameSync(tmpManifest, outManifest);

  console.log(`[sync-nasven-astrology] Synced ${syncedFiles.length} verified ${tradition} file(s) (${localManifest.pack_version}) from ${ref.slice(0, 12)} -> ${target}`);
}

if (process.argv[1] && resolve(process.argv[1]) === __filename) {
  main().catch((err) => {
    console.error(`[sync-nasven-astrology] ERROR: ${err.message}`);
    process.exit(1);
  });
}

/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Rule 18 Adapter: loads the pure Graha Laghava (Khemraj 1925) engine pulled
 * at build time from NavaSanganakah-Multiventures/nasven-astrology.
 *
 * Strictly isolated from Drik calculations: never falls back to modern ephemeris
 * or Drik constants. Returns `null` when unsynced (e.g. Cloudflare Workers or
 * bare local dev) so routes return a clean HTTP 503.
 */

import { existsSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

export const DEFAULT_GRAHALAGHAVA_DIR = resolve(
  process.cwd(),
  'shared/astrology-engines/grahalaghava'
);

export const EXPOSED_GRAHALAGHAVA_FUNCTIONS = [
  'calculateAyanamshaKhemraj',
  'sourceDayKhemraj',
  'ishtaDayKhemraj',
  'sourceCountDayKhemraj',
] as const;

export type GrahaLaghavaFn = (typeof EXPOSED_GRAHALAGHAVA_FUNCTIONS)[number];

interface KhemrajModule {
  calculateAyanamshaKhemraj: (input: Record<string, unknown>) => unknown;
  sourceDayKhemraj: (input: Record<string, unknown>) => unknown;
  ishtaDayKhemraj: (input: Record<string, unknown>) => unknown;
  sourceCountDayKhemraj: (input: Record<string, unknown>) => unknown;
}

export interface GrahaLaghavaSyncMeta {
  repository: string;
  ref: string;
  tradition: string;
  entry: string;
  synced_at?: string;
}

let cachedMod: KhemrajModule | null = null;
let cachedDir: string | null = null;

function readMeta(engineDir: string): GrahaLaghavaSyncMeta | null {
  const metaPath = join(engineDir, 'sync-meta.json');
  if (!existsSync(metaPath)) return null;
  try {
    return JSON.parse(readFileSync(metaPath, 'utf8')) as GrahaLaghavaSyncMeta;
  } catch {
    return null;
  }
}

async function loadModule(engineDir: string): Promise<KhemrajModule | null> {
  if (cachedMod && cachedDir === engineDir) return cachedMod;
  const entryPath = join(engineDir, 'src/api/khemraj.mjs');
  if (!existsSync(entryPath)) return null;
  let loaded: Partial<KhemrajModule>;
  try {
    loaded = (await import(pathToFileURL(entryPath).href)) as Partial<KhemrajModule>;
  } catch {
    return null;
  }
  for (const fn of EXPOSED_GRAHALAGHAVA_FUNCTIONS) {
    if (typeof loaded[fn] !== 'function') return null;
  }
  cachedMod = loaded as KhemrajModule;
  cachedDir = engineDir;
  return cachedMod;
}

export async function getGrahaLaghavaStatus(
  engineDir: string = DEFAULT_GRAHALAGHAVA_DIR
): Promise<{
  available: boolean;
  tradition: 'grahalaghava';
  source_mode: 'khemraj-1925-source-only';
  ref: string | null;
  functions: readonly GrahaLaghavaFn[];
}> {
  const mod = await loadModule(engineDir);
  const meta = mod ? readMeta(engineDir) : null;
  return {
    available: mod !== null,
    tradition: 'grahalaghava',
    source_mode: 'khemraj-1925-source-only',
    ref: meta?.ref ?? null,
    functions: EXPOSED_GRAHALAGHAVA_FUNCTIONS,
  };
}

export async function invokeGrahaLaghava(
  fn: GrahaLaghavaFn,
  input: Record<string, unknown>,
  engineDir: string = DEFAULT_GRAHALAGHAVA_DIR
): Promise<{ ok: true; data: unknown } | { ok: false; code: 'UNAVAILABLE' }> {
  const mod = await loadModule(engineDir);
  if (!mod) return { ok: false, code: 'UNAVAILABLE' };
  const result = mod[fn](input);
  return { ok: true, data: result };
}

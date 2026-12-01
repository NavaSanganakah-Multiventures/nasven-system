/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Encrypted Cloudflare Worker Secret Uploader
 *
 * Syncs non-empty CI secrets cleanly via `wrangler secret put` on stdin so:
 * - Secrets NEVER enter plain-text `vars` or `wrangler.deploy.json` (Rule 05 / Rule 19).
 * - Unset GitHub secrets warn and preserve the Worker's existing encrypted values.
 * - Weak secrets (< minLength) fail loudly instead of generating ephemeral random keys.
 */

import { spawnSync } from 'node:child_process';

export const CORE_WORKER_SECRET_KEYS = [
  'MIGRATION_ADMIN_SECRET',
  'JWT_ACCESS_SECRET',
  'JWT_REFRESH_SECRET',
  'INTERNAL_WORKER_SECRET',
] as const;

export interface SecretSyncOptions {
  keys?: readonly string[];
  env?: Record<string, string | undefined>;
  workerName?: string;
  configPath?: string;
  minLength?: number;
  executor?: (key: string, value: string, workerName: string, configPath: string) => { ok: boolean; error?: string };
}

export interface SecretSyncResult {
  pushed: string[];
  skipped: string[];
}

function defaultWranglerSecretExecutor(
  key: string,
  value: string,
  workerName: string,
  configPath: string
): { ok: boolean; error?: string } {
  const args = ['wrangler', 'secret', 'put', key, '--name', workerName, '-c', configPath];
  const res = spawnSync('npx', args, {
    input: value,
    stdio: ['pipe', 'pipe', 'pipe'],
    encoding: 'utf8',
    shell: process.platform === 'win32',
  });
  if (res.status === 0) {
    return { ok: true };
  }
  return {
    ok: false,
    error: `wrangler secret put exited with status ${res.status ?? 'unknown'}`,
  };
}

export function syncWorkerSecrets(options: SecretSyncOptions = {}): SecretSyncResult {
  const keys = options.keys || CORE_WORKER_SECRET_KEYS;
  const sourceEnv = options.env || process.env;
  const workerName = options.workerName || 'nasven-core-api';
  const configPath = options.configPath || 'infrastructure/cloudflare/wrangler.deploy.json';
  const minLength = options.minLength ?? 16;
  const executor = options.executor || defaultWranglerSecretExecutor;

  const pushed: string[] = [];
  const skipped: string[] = [];

  for (const key of keys) {
    const rawValue = sourceEnv[key];
    const value = typeof rawValue === 'string' ? rawValue.trim() : '';

    if (!value) {
      console.warn(`[NASVEN-SECRETS] ::warning::${key} is empty in environment — skipped (Worker retains current secret).`);
      skipped.push(key);
      continue;
    }

    if (value.length < minLength) {
      throw new Error(
        `[NASVEN-SECRETS] SECURITY: ${key} is shorter than minimum length (${minLength}); refusing to upload weak secret or invent random fallback.`
      );
    }

    const result = executor(key, value, workerName, configPath);
    if (!result.ok) {
      throw new Error(`[NASVEN-SECRETS] Failed to upload secret "${key}": ${result.error || 'unknown error'}`);
    }
    console.log(`[NASVEN-SECRETS] Uploaded encrypted binding: ${key}`);
    pushed.push(key);
  }

  return { pushed, skipped };
}

function parseCliArgs(argv: string[]): { keys?: string[]; configPath?: string; workerName?: string } {
  const out: { keys?: string[]; configPath?: string; workerName?: string } = {};
  for (const arg of argv) {
    if (arg.startsWith('--keys=')) {
      out.keys = arg.slice('--keys='.length).split(',').map((s) => s.trim()).filter(Boolean);
    } else if (arg.startsWith('--config=')) {
      out.configPath = arg.slice('--config='.length).trim();
    } else if (arg.startsWith('--name=')) {
      out.workerName = arg.slice('--name='.length).trim();
    }
  }
  return out;
}

if (typeof require !== 'undefined' && require.main === module) {
  const cli = parseCliArgs(process.argv.slice(2));
  syncWorkerSecrets(cli);
}

/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Encrypted Cloudflare Worker Secret Uploader
 *
 * Single authoritative uploader invoked by both `deploy-worker.yml` and `secrets-sync.yml`:
 * - Passes secrets ONLY via `wrangler secret put` stdin (never CLI args or plain `vars`).
 * - Skips unset secrets with warnings so existing Worker bindings stay intact.
 * - Enforces per-key minimum length instead of generating ephemeral random keys.
 */

import { spawnSync } from 'node:child_process';
import { WORKER_RUNTIME_SECRET_KEYS } from './prepare-worker-deploy';

export const WORKER_SECRET_MIN_LENGTHS: Record<string, number> = {
  MIGRATION_ADMIN_SECRET: 16,
  JWT_ACCESS_SECRET: 16,
  JWT_REFRESH_SECRET: 16,
  INTERNAL_WORKER_SECRET: 16,
  LIVEKIT_API_KEY: 12,
  LIVEKIT_API_SECRET: 16,
  PORTAL_ENCRYPTION_KEY: 32,
  SMTP_USER: 1,
  SMTP_PASS: 8,
  RAZORPAY_KEY_ID: 8,
  RAZORPAY_KEY_SECRET: 8,
  RAZORPAY_WEBHOOK_SECRET: 8,
  ZOHO_PAYMENTS_ACCOUNT_ID: 4,
  ZOHO_PAYMENTS_API_KEY: 8,
  ZOHO_PAYMENTS_SIGNING_KEY: 8,
  ZOHO_PAYMENTS_WEBHOOK_SECRET: 8,
  ZOHO_PAYMENTS_CLIENT_ID: 8,
  ZOHO_PAYMENTS_CLIENT_SECRET: 8,
  ZOHO_PAYMENTS_REFRESH_TOKEN: 8,
  // An IPv4 address is ~13 chars; the list can legitimately be that short.
  ADMIN_ALLOWED_IPS: 7,
  ADMIN_EMERGENCY_KEY: 16,
};

export interface SecretSyncOptions {
  keys?: readonly string[];
  env?: Record<string, string | undefined>;
  workerName?: string;
  configPath?: string;
  timeoutMs?: number;
  executor?: (
    key: string,
    value: string,
    workerName: string,
    configPath: string,
    timeoutMs: number
  ) => { ok: boolean; error?: string };
}

export interface SecretSyncResult {
  pushed: string[];
  skipped: string[];
}

function sanitizeErrorDetail(raw: string | undefined, secretValue: string): string {
  const cleaned = (raw || '').replaceAll(secretValue, '[REDACTED]').trim();
  if (!cleaned) return 'no stderr';
  return cleaned.length > 300 ? `${cleaned.slice(0, 300)}...` : cleaned;
}

function defaultWranglerSecretExecutor(
  key: string,
  value: string,
  workerName: string,
  configPath: string,
  timeoutMs: number
): { ok: boolean; error?: string } {
  const args = ['wrangler', 'secret', 'put', key, '--name', workerName, '-c', configPath];
  const res = spawnSync('npx', args, {
    input: value,
    stdio: ['pipe', 'pipe', 'pipe'],
    encoding: 'utf8',
    shell: process.platform === 'win32',
    timeout: timeoutMs,
  });

  if (res.status === 0 && !res.error) {
    return { ok: true };
  }

  if (res.error) {
    return {
      ok: false,
      error: `wrangler secret put failed (${res.error.message}): ${sanitizeErrorDetail(res.stderr, value)}`,
    };
  }

  return {
    ok: false,
    error: `wrangler secret put exited with status ${res.status ?? 'unknown'}: ${sanitizeErrorDetail(res.stderr, value)}`,
  };
}

export function syncWorkerSecrets(options: SecretSyncOptions = {}): SecretSyncResult {
  const keys = options.keys || WORKER_RUNTIME_SECRET_KEYS;
  const sourceEnv = options.env || process.env;
  const workerName = options.workerName || 'nasven-core-api';
  const configPath = options.configPath || 'infrastructure/cloudflare/wrangler.deploy.json';
  const timeoutMs = options.timeoutMs ?? 120_000;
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

    const minLength = WORKER_SECRET_MIN_LENGTHS[key] ?? 16;
    if (value.length < minLength) {
      throw new Error(
        `[NASVEN-SECRETS] SECURITY: ${key} is shorter than minimum length (${minLength}); refusing weak secret or random fallback.`
      );
    }

    const result = executor(key, value, workerName, configPath, timeoutMs);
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

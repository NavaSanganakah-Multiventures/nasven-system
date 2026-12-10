/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Cloudflare Worker Deployment Config Helper
 *
 * Prepares the deployment-safe Wrangler configuration for Cloudflare Workers:
 * - Removes `limits` (incompatible with Workers Free plan) and `queues` (Rule 05 / #271).
 * - Strictly forbids ANY protected secret key (even blank/whitespace) inside plain `vars`
 *   so encrypted secrets are managed solely via `sync-worker-secrets.ts` (`wrangler secret put`).
 */

import fs from 'node:fs';
import path from 'node:path';

export interface WranglerConfig {
  name: string;
  queues?: unknown;
  limits?: unknown;
  vars?: Record<string, string>;
  [key: string]: unknown;
}

export interface PrepareWorkerConfigOptions {
  configPath?: string;
  targetPath?: string;
}

/** Encrypted secrets pushed cleanly to the Worker via `sync-worker-secrets.ts`. */
export const WORKER_RUNTIME_SECRET_KEYS = [
  'MIGRATION_ADMIN_SECRET',
  'JWT_ACCESS_SECRET',
  'JWT_REFRESH_SECRET',
  'INTERNAL_WORKER_SECRET',
  'LIVEKIT_API_KEY',
  'LIVEKIT_API_SECRET',
  'PORTAL_ENCRYPTION_KEY',
  'SMTP_USER',
  'SMTP_PASS',
  'RAZORPAY_KEY_ID',
  'RAZORPAY_KEY_SECRET',
  'RAZORPAY_WEBHOOK_SECRET',
  'ZOHO_PAYMENTS_ACCOUNT_ID',
  'ZOHO_PAYMENTS_API_KEY',
  'ZOHO_PAYMENTS_SIGNING_KEY',
  'ZOHO_PAYMENTS_WEBHOOK_SECRET',
  'ZOHO_PAYMENTS_CLIENT_ID',
  'ZOHO_PAYMENTS_CLIENT_SECRET',
  'ZOHO_PAYMENTS_REFRESH_TOKEN',
  // Superadmin hardening: IP perimeter + emergency rescue key
  'ADMIN_ALLOWED_IPS',
  'ADMIN_EMERGENCY_KEY',
  // Asterisk telephony (ARI call control; fetch-based, Workers-compatible)
  'ASTERISK_ARI_URL',
  'ASTERISK_ARI_USERNAME',
  'ASTERISK_ARI_PASSWORD',
  'ASTERISK_TRUNK_ENDPOINT',
  'ASTERISK_CALL_CONTEXT',
] as const;

/** CI/VPS-only secrets forbidden in both Worker `vars` and Worker secret bindings (docs/secrets.md). */
export const NON_WORKER_GUARDED_SECRETS = [
  'NASVEN_DB_PASSWORD',
  'NEON_DATABASE_URL',
  'CLOUDFLARE_API_TOKEN',
] as const;

/** Complete set of protected secret keys that must never appear in `wrangler.jsonc` `[vars]`. */
export const PROTECTED_WORKER_SECRET_KEYS = new Set<string>([
  ...WORKER_RUNTIME_SECRET_KEYS,
  ...NON_WORKER_GUARDED_SECRETS,
]);

/** Robust JSON comment stripper that respects quoted string literals. */
export function stripJsonComments(text: string): string {
  let insideString = false;
  let singleComment = false;
  let multiComment = false;
  let out = '';

  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    const n = text[i + 1];

    if (insideString) {
      if (c === '\\') {
        out += c + (n || '');
        i++;
      } else {
        if (c === '"') insideString = false;
        out += c;
      }
    } else if (singleComment) {
      if (c === '\n') {
        singleComment = false;
        out += c;
      }
    } else if (multiComment) {
      if (c === '*' && n === '/') {
        multiComment = false;
        i++;
      }
    } else {
      if (c === '"') {
        insideString = true;
        out += c;
      } else if (c === '/' && n === '/') {
        singleComment = true;
        i++;
      } else if (c === '/' && n === '*') {
        multiComment = true;
        i++;
      } else {
        out += c;
      }
    }
  }
  return out;
}

/** Remove `limits`/`queues` and reject any protected secret key in plain `vars`. */
export function sanitizeWorkerConfig(config: WranglerConfig): WranglerConfig {
  const sanitized: WranglerConfig = { ...config };

  // Cloudflare Free plan rejects explicit CPU limits with error 100328.
  delete sanitized.limits;

  // Cloudflare Queues removed to prevent binding resets and link breakage (#271).
  delete sanitized.queues;

  if (sanitized.vars && typeof sanitized.vars === 'object') {
    for (const key of Object.keys(sanitized.vars)) {
      if (PROTECTED_WORKER_SECRET_KEYS.has(key)) {
        throw new Error(
          `[NASVEN-DEPLOY] SECURITY: Protected secret key "${key}" must not appear in plain-text vars. Configure it via wrangler secret put / sync-worker-secrets.ts instead.`
        );
      }
    }
  }

  return sanitized;
}

export function prepareWorkerDeployConfig(options: PrepareWorkerConfigOptions = {}): string {
  const rootDir = process.cwd();
  const configPath = options.configPath || path.resolve(rootDir, 'infrastructure/cloudflare/wrangler.jsonc');
  const targetPath = options.targetPath || path.resolve(rootDir, 'infrastructure/cloudflare/wrangler.deploy.json');

  if (!fs.existsSync(configPath)) {
    throw new Error(`Wrangler config not found at: ${configPath}`);
  }

  const raw = fs.readFileSync(configPath, 'utf8');
  const parsed: WranglerConfig = JSON.parse(stripJsonComments(raw));
  const sanitized = sanitizeWorkerConfig(parsed);

  fs.mkdirSync(path.dirname(targetPath), { recursive: true });
  fs.writeFileSync(targetPath, JSON.stringify(sanitized, null, 2), 'utf8');
  console.log(`[NASVEN-DEPLOY] Prepared secret-free deployment config at: ${targetPath}`);
  return targetPath;
}

if (typeof require !== 'undefined' && require.main === module) {
  prepareWorkerDeployConfig();
}

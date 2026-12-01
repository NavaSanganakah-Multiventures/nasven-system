/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Cloudflare Worker Deployment Config Helper
 *
 * Prepares the deployment-safe Wrangler configuration for Cloudflare Workers:
 * - Removes `limits` (incompatible with Workers Free plan) and `queues` (Rule 05 / #271).
 * - Guarantees zero sensitive secrets are written into plain-text `vars` (Rule 05 / Rule 19).
 *   Runtime secrets are provisioned exclusively as encrypted Worker secrets via
 *   `sync-worker-secrets.ts` / `.github/workflows/secrets-sync.yml` (`wrangler secret put`).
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

/**
 * Protected secret names that MUST ONLY live in Cloudflare encrypted secrets
 * bindings, never in plain-text `[vars]` in `wrangler.jsonc` or `wrangler.deploy.json`.
 */
export const PROTECTED_WORKER_SECRET_KEYS = new Set<string>([
  'JWT_ACCESS_SECRET',
  'JWT_REFRESH_SECRET',
  'INTERNAL_WORKER_SECRET',
  'MIGRATION_ADMIN_SECRET',
  'LIVEKIT_API_KEY',
  'LIVEKIT_API_SECRET',
  'PORTAL_ENCRYPTION_KEY',
  'SMTP_USER',
  'SMTP_PASS',
  'RAZORPAY_KEY_ID',
  'RAZORPAY_KEY_SECRET',
  'RAZORPAY_WEBHOOK_SECRET',
  'NASVEN_DB_PASSWORD',
  'NEON_DATABASE_URL',
  'CLOUDFLARE_API_TOKEN',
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

/** Remove `limits`/`queues` and block/strip protected secrets from plain `vars`. */
export function sanitizeWorkerConfig(config: WranglerConfig): WranglerConfig {
  const sanitized: WranglerConfig = { ...config };

  // Cloudflare Free plan rejects explicit CPU limits with error 100328.
  delete sanitized.limits;

  // Cloudflare Queues removed to prevent binding resets and link breakage (#271).
  delete sanitized.queues;

  if (sanitized.vars && typeof sanitized.vars === 'object') {
    const cleanVars: Record<string, string> = {};
    for (const [key, value] of Object.entries(sanitized.vars)) {
      if (PROTECTED_WORKER_SECRET_KEYS.has(key)) {
        if (typeof value === 'string' && value.trim().length > 0) {
          throw new Error(
            `[NASVEN-DEPLOY] SECURITY: Protected secret "${key}" must NOT be configured in plain-text vars. Sync it via wrangler secret put / secrets-sync.yml instead.`
          );
        }
        continue;
      }
      cleanVars[key] = value;
    }
    sanitized.vars = cleanVars;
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

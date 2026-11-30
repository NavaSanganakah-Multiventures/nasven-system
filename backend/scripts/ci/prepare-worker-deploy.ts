/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Cloudflare Worker Deployment Config Helper
 *
 * Prepares the production deployment configuration for Cloudflare Workers.
 * Ensures zero-queue deployment to avoid link breakages, strips CPU limits for
 * plan compatibility, and injects required production secrets.
 */

import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

interface WranglerConfig {
  name: string;
  queues?: unknown;
  limits?: unknown;
  vars?: Record<string, string>;
  [key: string]: unknown;
}

/** Robust JSON comment stripper that respects quoted string literals. */
function stripJsonComments(text: string): string {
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

export function prepareWorkerDeployConfig(): string {
  const rootDir = process.cwd();
  const configPath = path.resolve(rootDir, 'infrastructure/cloudflare/wrangler.jsonc');
  const targetPath = path.resolve(rootDir, 'infrastructure/cloudflare/wrangler.deploy.json');

  if (!fs.existsSync(configPath)) {
    throw new Error(`Wrangler config not found at: ${configPath}`);
  }

  const raw = fs.readFileSync(configPath, 'utf8');
  const config: WranglerConfig = JSON.parse(stripJsonComments(raw));

  // Cloudflare Free plan rejects explicit CPU limits with error 100328.
  delete config.limits;

  // Cloudflare Queues permanently removed to prevent route/binding resets and link breakage.
  delete config.queues;

  if (!config.vars || typeof config.vars !== 'object') config.vars = {};
  const varsObj = config.vars as Record<string, string>;

  // Inject required production secrets from CI environment or high-entropy generated keys
  const secretsToInject = [
    'JWT_ACCESS_SECRET',
    'JWT_REFRESH_SECRET',
    'INTERNAL_WORKER_SECRET',
    'MIGRATION_ADMIN_SECRET',
  ];
  for (const s of secretsToInject) {
    if (!varsObj[s] || varsObj[s].trim().length < 16) {
      const fromEnv = process.env[s]?.trim();
      varsObj[s] = (fromEnv && fromEnv.length >= 16) ? fromEnv : crypto.randomBytes(32).toString('hex');
    }
  }

  fs.writeFileSync(targetPath, JSON.stringify(config, null, 2), 'utf8');
  console.log(`[NASVEN-DEPLOY] Prepared deployment config written to: ${targetPath}`);
  return targetPath;
}

if (require.main === module) {
  prepareWorkerDeployConfig();
}

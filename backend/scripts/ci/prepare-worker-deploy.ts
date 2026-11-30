/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Cloudflare Worker Deployment Config & Queue Provisioning Helper
 *
 * Verifies and provisions Cloudflare Queues before deploy. If queues are not
 * supported on the account plan or the token lacks queue permissions, it safely
 * omits the queues binding from the deployment config so the API Worker goes live
 * without crashing.
 */

import { execSync } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

interface WranglerConfig {
  name: string;
  queues?: {
    producers?: Array<{ binding: string; queue: string }>;
    consumers?: Array<{ queue: string; max_batch_size?: number; max_batch_timeout?: number }>;
  };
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

  if (config.queues) {
    const queueNames = new Set<string>();
    for (const p of config.queues.producers || []) {
      if (p.queue && /^[a-zA-Z0-9_-]+$/.test(p.queue)) queueNames.add(p.queue);
    }
    for (const c of config.queues.consumers || []) {
      if (c.queue && /^[a-zA-Z0-9_-]+$/.test(c.queue)) queueNames.add(c.queue);
    }

    let allQueuesReady = queueNames.size > 0;

    for (const queueName of queueNames) {
      console.log(`[NASVEN-DEPLOY] Checking Cloudflare Queue: ${queueName}`);
      let ready = false;
      try {
        execSync(`npx wrangler queues create "${queueName}"`, { stdio: 'pipe', timeout: 30000 });
        console.log(`[NASVEN-DEPLOY] Queue "${queueName}" provisioned successfully.`);
        ready = true;
      } catch (err: unknown) {
        const execErr = err as { stdout?: Buffer; stderr?: Buffer; message?: string };
        const out = ((execErr.stdout?.toString() || '') + ' ' + (execErr.stderr?.toString() || '')).toLowerCase();

        if (out.includes('already exists') || out.includes('already_exists')) {
          console.log(`[NASVEN-DEPLOY] Queue "${queueName}" already exists.`);
          ready = true;
        } else {
          console.warn(`[NASVEN-DEPLOY] Notice on queue "${queueName}":`, (execErr.stderr?.toString() || execErr.message || '').trim());
          try {
            const list = execSync('npx wrangler queues list', { stdio: 'pipe', timeout: 30000 }).toString();
            const queueInList = list.split('\n').some((line) => {
              const trimmed = line.trim();
              return trimmed === queueName || trimmed.startsWith(`${queueName} `) || trimmed.includes(`"${queueName}"`);
            });
            if (queueInList) {
              console.log(`[NASVEN-DEPLOY] Queue "${queueName}" verified in active queues.`);
              ready = true;
            }
          } catch {
            // List check unavailable
          }
        }
      }

      if (!ready) {
        allQueuesReady = false;
        break;
      }
    }

    if (!allQueuesReady) {
      console.warn(`[NASVEN-DEPLOY] Cloudflare Queues are unavailable on this account/token. Omitting queues binding to ensure Worker deploys.`);
      delete config.queues;
    }
  }

  fs.writeFileSync(targetPath, JSON.stringify(config, null, 2), 'utf8');
  console.log(`[NASVEN-DEPLOY] Prepared deployment config written to: ${targetPath}`);
  return targetPath;
}

if (require.main === module) {
  prepareWorkerDeployConfig();
}

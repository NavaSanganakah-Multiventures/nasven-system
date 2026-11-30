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

function stripJsonComments(text: string): string {
  return text.replace(/\/\*[\s\S]*?\*\/|([^:]|^)\/\/.*$/gm, '$1');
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

  if (config.queues) {
    const queueName = config.queues.producers?.[0]?.queue || 'nasven-dispatch';
    console.log(`[NASVEN-DEPLOY] Checking Cloudflare Queue: ${queueName}`);

    let queueReady = false;
    try {
      execSync(`npx wrangler queues create ${queueName}`, { stdio: 'pipe' });
      console.log(`[NASVEN-DEPLOY] Queue "${queueName}" provisioned successfully.`);
      queueReady = true;
    } catch (err: unknown) {
      const execErr = err as { stdout?: Buffer; stderr?: Buffer; message?: string };
      const output = ((execErr.stdout?.toString() || '') + ' ' + (execErr.stderr?.toString() || '')).toLowerCase();

      if (output.includes('already exists') || output.includes('already_exists')) {
        console.log(`[NASVEN-DEPLOY] Queue "${queueName}" already exists.`);
        queueReady = true;
      } else {
        console.warn(`[NASVEN-DEPLOY] Notice on queue creation:`, (execErr.stderr?.toString() || execErr.message || '').trim());
        try {
          const listOutput = execSync('npx wrangler queues list', { stdio: 'pipe' }).toString();
          if (listOutput.includes(queueName)) {
            console.log(`[NASVEN-DEPLOY] Queue "${queueName}" found in active queues list.`);
            queueReady = true;
          }
        } catch {
          // List check not accessible
        }
      }
    }

    if (!queueReady) {
      console.warn(`[NASVEN-DEPLOY] Cloudflare Queue "${queueName}" is unavailable. Omitting queues binding to ensure Worker deploys.`);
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

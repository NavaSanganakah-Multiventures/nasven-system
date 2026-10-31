/**
 * Starts the production standalone server.
 *
 * `next start` cannot be used with `output: "standalone"`, and the generated
 * `.next/standalone/server.js` does not read `.env*` files on its own. This
 * wrapper fills both gaps:
 *
 * - loads `.env.production.local`, `.env.local`, `.env.production`, `.env`
 * - defaults `PORT` to 3000 and `HOSTNAME` to 0.0.0.0
 * - runs `.next/standalone/server.js`
 *
 * Run it with `npm start` after `npm run build`.
 */
import { spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import path from 'node:path';
import nextEnv from '@next/env';

// @next/env is CommonJS, so named imports are not available from ESM.
const { loadEnvConfig } = nextEnv;

const root = process.cwd();
const serverFile = path.join(root, '.next', 'standalone', 'server.js');

if (!existsSync(serverFile)) {
  console.error(
    '\n[start] .next/standalone/server.js not found.\n' +
      'Run `npm run build` first.\n',
  );
  process.exit(1);
}

// Production env files: .env.production.local, .env.local, .env.production, .env
// (later files have lower priority; values already set in the environment win).
loadEnvConfig(root, false);

const port = process.env.PORT || '3000';
const hostname = process.env.HOSTNAME || '0.0.0.0';

console.log(`[start] Starting standalone server on http://${hostname}:${port}`);

const child = spawn(process.execPath, [serverFile], {
  stdio: 'inherit',
  env: {
    ...process.env,
    NODE_ENV: 'production',
    HOSTNAME: hostname,
    PORT: port,
  },
});

for (const signal of ['SIGINT', 'SIGTERM']) {
  process.on(signal, () => {
    if (!child.killed) child.kill(signal);
  });
}

child.on('error', (error) => {
  console.error('[start] Failed to start server:', error);
  process.exit(1);
});

child.on('exit', (code, signal) => {
  if (signal) {
    process.kill(process.pid, signal);
    return;
  }
  process.exit(code ?? 0);
});

import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { spawn } from 'node:child_process';
import { createServer } from 'node:net';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';

// CI rehearsal only. Do not inherit provider credentials, production DB/URLs,
// or caller-supplied PORT. The real Hono entry point uses a mock database.
async function unusedPort(): Promise<number> {
  const socket = createServer();
  await new Promise<void>((resolve, reject) => {
    socket.once('error', reject);
    socket.listen(0, '127.0.0.1', resolve);
  });
  const address = socket.address();
  assert.ok(address && typeof address !== 'string');
  const port = address.port;
  await new Promise<void>((resolve, reject) => socket.close(error => error ? reject(error) : resolve()));
  return port;
}

export async function smokeCoreRequestBasedHttp() {
  const port = await unusedPort();
  const root = resolve(__dirname, '../..');
  const entry = join(root, 'backend/services/core-api/src/server.ts');
  const loader = pathToFileURL(createRequire(join(root, 'package.json')).resolve('tsx')).href;
  // loadEnvFiles() looks at cwd. Use an empty isolated directory and absolute
  // source/loader paths so a developer checkout's .env cannot reach this child.
  const isolated = await mkdtemp(join(tmpdir(), 'nasven-core-http-'));
  try {
    await runSmoke(port, entry, loader, isolated);
  } finally {
    await rm(isolated, { recursive: true, force: true });
  }
}

async function runSmoke(port: number, entry: string, loader: string, isolated: string) {
  const child = spawn(process.execPath, ['--import', loader, entry], {
    cwd: isolated,
    env: {
      PATH: process.env.PATH || '',
      HOME: isolated,
      TMPDIR: isolated,
      NODE_ENV: 'test',
      PLATFORM: 'cloud-run',
      RUNTIME: 'node-vps',
      PORT: String(port),
      USE_REAL_DB: 'false',
      // Cloud Run needs explicit OIDC with an exact audience and service account; anything else answers 503.
      SCHEDULER_AUTH: 'oidc',
      SCHEDULER_OIDC_AUDIENCE: 'https://core.example.test',
      SCHEDULER_INVOKER_SA: 'scheduler@proj.iam.gserviceaccount.com',
    },
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  let output = '';
  let error: Error | undefined;
  child.on('error', err => { error = err; });
  child.stdout.on('data', chunk => { output = (output + chunk.toString()).slice(-10000); });
  child.stderr.on('data', chunk => { output = (output + chunk.toString()).slice(-10000); });
  const exited = new Promise<void>(resolve => child.once('close', () => resolve()));
  try {
    const base = 'http://127.0.0.1:' + port;
    let live: Response | undefined;
    const deadline = Date.now() + 30000;
    while (Date.now() < deadline) {
      if (error || child.exitCode !== null || child.signalCode !== null) {
        throw new Error('Core rehearsal exited before readiness');
      }
      try {
        const response = await fetch(base + '/live', { signal: AbortSignal.timeout(500) });
        if (response.ok) { live = response; break; }
      } catch {
        // A request-based instance may still be starting.
      }
      await new Promise(resolve => setTimeout(resolve, 200));
    }
    assert.ok(live, 'Core API must serve /live on assigned PORT');
    const body = await live.json() as { status: string; platform: string };
    assert.equal(body.status, 'UP');
    assert.equal(body.platform, 'cloud-run');
    const denied = await fetch(base + '/api/v1/system/internal/cron/outbox-tick', {
      method: 'POST', signal: AbortSignal.timeout(2000),
    });
    assert.equal(denied.status, 401, 'An unauthenticated tick must be denied');
    const withSecret = await fetch(base + '/api/v1/system/internal/cron/outbox-tick', {
      method: 'POST', headers: { 'X-Internal-Secret': randomBytes(16).toString('hex') }, signal: AbortSignal.timeout(2000),
    });
    assert.equal(withSecret.status, 401, 'A secret header is ignored in oidc mode');
    // Allow the previous five-second Node interval to have fired, if retained.
    await new Promise(resolve => setTimeout(resolve, 5500));
    assert.match(output, /in-process timer disabled; external trigger required/);
    assert.doesNotMatch(output, /interval job started every/);
    console.log('[PASS] actual Core HTTP listener on assigned PORT; no local timer; unauthenticated tick denied');
  } finally {
    child.kill('SIGTERM');
    const force = setTimeout(() => child.kill('SIGKILL'), 5000);
    await exited;
    clearTimeout(force);
  }
}

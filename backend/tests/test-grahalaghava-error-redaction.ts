import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createGrahaLaghavaRouter } from '../services/core-api/src/modules/astrology/grahalaghava.routes';

async function main(): Promise<void> {
  const engineDir = mkdtempSync(join(tmpdir(), 'nasven-grahalaghava-test-'));
  try {
    const entryDir = join(engineDir, 'src/api');
    mkdirSync(entryDir, { recursive: true });
    writeFileSync(join(entryDir, 'khemraj.mjs'), [
      'export const calculateAyanamshaKhemraj = () => { const error = new Error("TOKEN=private"); error.name = "SECRET=private-name"; throw error };',
      'export const sourceDayKhemraj = calculateAyanamshaKhemraj;',
      'export const ishtaDayKhemraj = calculateAyanamshaKhemraj;',
      'export const sourceCountDayKhemraj = calculateAyanamshaKhemraj;',
    ].join('\n'));

    const router = createGrahaLaghavaRouter(undefined, engineDir);
    const logs: string[] = [];
    const originalError = console.error;
    console.error = (...args: unknown[]) => { logs.push(args.map(String).join(' ')); };
    let response: Response;
    try {
      response = await router.request('/source-day', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: '{}',
      });
    } finally {
      console.error = originalError;
    }
    assert.equal(response.status, 400);
    assert.deepEqual(await response.json(), {
      success: false,
      error: { code: 'INVALID_INPUT', message: 'Invalid source input.' },
    });
    assert.equal(logs.length, 1);
    assert(!logs[0].includes('private'), 'server log must not expose the engine exception');
    assert(logs[0].includes('engine_failure'), 'server log should retain a safe failure category');
    console.log('Graha Laghava public error redaction: passed');
  } finally {
    rmSync(engineDir, { recursive: true, force: true });
  }
}

main().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});

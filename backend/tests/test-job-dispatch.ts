/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Integration Test: Heavy-Worker Dispatch Reliability
 *
 * Verifies the Cloud Run-safe dispatch path:
 * 1. A transient worker failure (503) is retried and the job is accepted.
 * 2. A permanently unreachable worker is retried a bounded number of times,
 *    then reported as failed instead of leaving the row PENDING.
 *
 * The driver is a local throwaway HTTP server; NODE_ENV=test activates the
 * in-memory database mock, so no PostgreSQL is required.
 */

import http from 'node:http';

let passed = 0;
let failed = 0;

function assert(condition: boolean, testName: string, detail?: string) {
  if (condition) {
    console.log(`[PASS] ${testName}`);
    passed++;
  } else {
    console.error(`[FAIL] ${testName} - ${detail || 'Assertion failed'}`);
    failed++;
  }
}

interface StubState {
  transientHits: number;
  downHits: number;
}

function startStubWorker(): Promise<{
  url: string;
  state: StubState;
  close: () => Promise<void>;
}> {
  const state: StubState = { transientHits: 0, downHits: 0 };

  const server = http.createServer((req, res) => {
    const chunks: Buffer[] = [];
    req.on('data', (chunk: Buffer) => chunks.push(chunk));
    req.on('end', () => {
      let mode = 'transient';
      try {
        const body = JSON.parse(Buffer.concat(chunks).toString('utf8'));
        mode = body?.payload?.mode || 'transient';
      } catch {
        /* default to transient */
      }

      if (mode === 'down') {
        state.downHits++;
        res.statusCode = 503;
        res.end('down');
        return;
      }

      state.transientHits++;
      // Fail the first attempt, accept the retry.
      res.statusCode = state.transientHits === 1 ? 503 : 202;
      res.end(JSON.stringify({ status: state.transientHits === 1 ? 'FAILED' : 'PROCESSING' }));
    });
  });

  return new Promise((resolve) => {
    server.listen(0, '127.0.0.1', () => {
      const address = server.address();
      const port = typeof address === 'object' && address ? address.port : 0;
      resolve({
        url: `http://127.0.0.1:${port}`,
        state,
        close: () => new Promise<void>((done) => server.close(() => done())),
      });
    });
  });
}

async function main() {
  const stub = await startStubWorker();
  process.env.PYTHON_WORKER_URL = stub.url;
  process.env.INTERNAL_WORKER_SECRET = 'test-internal-secret';

  // Import after setting env: the env module caches PYTHON_WORKER_URL.
  const { dispatchJobToWorker } = await import(
    '../services/core-api/src/modules/jobs/jobs.dispatcher'
  );

  const transient = await dispatchJobToWorker({
    jobId: 'job-transient',
    orgId: 'org-test',
    jobType: 'PDF_INVOICE',
    payload: { mode: 'transient' },
  });
  assert(transient === true, 'dispatch succeeds after a transient 503', `hits=${stub.state.transientHits}`);
  assert(stub.state.transientHits === 2, 'dispatch stops after the worker accepts', `hits=${stub.state.transientHits}`);

  const down = await dispatchJobToWorker({
    jobId: 'job-down',
    orgId: 'org-test',
    jobType: 'PDF_INVOICE',
    payload: { mode: 'down' },
  });
  assert(down === false, 'dispatch reports failure when the worker stays down');
  assert(stub.state.downHits === 3, 'dispatch retries a bounded number of times', `hits=${stub.state.downHits}`);

  await stub.close();

  console.log(`\n===== RESULT: ${passed} passed, ${failed} failed =====\n`);
  if (failed > 0) process.exit(1);
}

main().catch((err) => {
  console.error('[FAIL] job dispatch suite crashed', err);
  process.exit(1);
});

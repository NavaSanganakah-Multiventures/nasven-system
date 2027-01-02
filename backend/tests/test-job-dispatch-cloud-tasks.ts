/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Offline test: JOB_DISPATCH_MODE direct vs cloud-tasks dispatch.
 * Uses a local stub worker and an injected fetch; no network, no GCP.
 */
import http from 'node:http';
import assert from 'node:assert/strict';

let failures = 0;
async function check(name: string, fn: () => Promise<void> | void) {
  try { await fn(); console.log(`[PASS] ${name}`); }
  catch (err: any) { failures++; console.error(`[FAIL] ${name} - ${err?.message || err}`); }
}

const secretHeaders: string[] = [];
let directHits = 0;
const server = http.createServer((req, res) => {
  directHits++;
  secretHeaders.push(String(req.headers['x-internal-secret'] || ''));
  req.resume();
  res.statusCode = 202;
  res.end('{}');
});

async function main() {
  await new Promise<void>((r) => server.listen(0, '127.0.0.1', () => r()));
  const port = (server.address() as any).port;
  const workerUrl = `http://127.0.0.1:${port}`;
  process.env.PYTHON_WORKER_URL = workerUrl;
  process.env.INTERNAL_WORKER_SECRET = 'test-internal-secret';
  const taskWorkerUrl = 'https://worker.example.run.app';
  process.env.CLOUD_TASKS_WORKER_URL = `${taskWorkerUrl}/`;
  process.env.GCP_PROJECT = 'proj-x';
  process.env.CLOUD_TASKS_LOCATION = 'asia-south1';
  process.env.CLOUD_TASKS_QUEUE = 'q-jobs';
  process.env.CLOUD_TASKS_INVOKER_SA = 'invoker@proj-x.iam.gserviceaccount.com';

  const { dispatchJobToWorker } = await import('../services/core-api/src/modules/jobs/jobs.dispatcher');
  const { getDispatchMode } = await import('../services/core-api/src/core/config/env.jobs');
  const { enqueueCloudTask, buildTaskRequest } = await import('../services/core-api/src/modules/jobs/jobs.cloudtasks');
  const { db } = await import('../services/core-api/src/core/db/pool');

  const job = { jobId: 'job-1', orgId: 'org-1', jobType: 'PDF_INVOICE', payload: { a: 1 } };

  await check('unset flag means direct', () => {
    delete process.env.JOB_DISPATCH_MODE;
    assert.equal(getDispatchMode(), 'direct');
  });
  await check('unknown value falls back to direct', () => {
    process.env.JOB_DISPATCH_MODE = 'kafka';
    assert.equal(getDispatchMode(), 'direct');
    process.env.JOB_DISPATCH_MODE = 'Cloud-Tasks';
    assert.equal(getDispatchMode(), 'cloud-tasks');
  });
  await check('direct mode posts /internal/jobs/dispatch with X-Internal-Secret', async () => {
    delete process.env.JOB_DISPATCH_MODE;
    assert.equal(await dispatchJobToWorker(job), true);
    assert.equal(directHits, 1);
    assert.equal(secretHeaders[0], 'test-internal-secret');
  });

  await check('task request: name, OIDC, url, no secret', () => {
    const req = buildTaskRequest(job);
    const task = req.body.task;
    assert.equal(req.url, 'https://cloudtasks.googleapis.com/v2/projects/proj-x/locations/asia-south1/queues/q-jobs/tasks');
    assert.equal(task.name, 'projects/proj-x/locations/asia-south1/queues/q-jobs/tasks/job-job-1');
    assert.equal(task.httpRequest.url, `${taskWorkerUrl}/internal/jobs/run`, 'target is CLOUD_TASKS_WORKER_URL, not PYTHON_WORKER_URL');
    assert.equal(task.httpRequest.oidcToken.serviceAccountEmail, 'invoker@proj-x.iam.gserviceaccount.com');
    assert.equal(task.httpRequest.oidcToken.audience, taskWorkerUrl);
    assert.equal(task.dispatchDeadline, '300s');
    const serialized = JSON.stringify(req);
    assert.ok(!serialized.includes('test-internal-secret'));
    assert.ok(!/x-internal-secret/i.test(serialized));
    assert.deepEqual(JSON.parse(Buffer.from(task.httpRequest.body, 'base64').toString()), job);
  });

  const okFetch = (status: number, seen: any[]) => (async (url: any, init: any) => {
    seen.push({ url: String(url), init });
    return new Response('{}', { status });
  }) as typeof fetch;

  await check('cloud-tasks needs an https CLOUD_TASKS_WORKER_URL; PYTHON_WORKER_URL is never used', async () => {
    const seen: any[] = [];
    const deps = { fetchFn: okFetch(200, seen), getToken: async () => 't' };
    for (const bad of ['', workerUrl, 'ftp://x.example']) {
      process.env.CLOUD_TASKS_WORKER_URL = bad;
      assert.equal(await enqueueCloudTask(job, deps), false, `rejects "${bad}"`);
    }
    assert.equal(seen.length, 0);
    process.env.CLOUD_TASKS_WORKER_URL = `${taskWorkerUrl}/`;
  });
  await check('kill switch: direct mode keeps using PYTHON_WORKER_URL while the cloud-tasks URL is set', async () => {
    delete process.env.JOB_DISPATCH_MODE;
    const before = directHits;
    assert.equal(await dispatchJobToWorker({ ...job, jobId: 'job-direct' }), true);
    assert.equal(directHits, before + 1);
  });
  await check('enqueue sends bearer token and treats 200 as success', async () => {
    const seen: any[] = [];
    assert.equal(await enqueueCloudTask(job, { fetchFn: okFetch(200, seen), getToken: async () => 'tok' }), true);
    assert.equal(seen[0].init.headers.Authorization, 'Bearer tok');
  });
  await check('duplicate enqueue (409 ALREADY_EXISTS) is success', async () => {
    assert.equal(await enqueueCloudTask(job, { fetchFn: okFetch(409, []), getToken: async () => 't' }), true);
  });
  await check('enqueue 500 or token failure returns false', async () => {
    assert.equal(await enqueueCloudTask(job, { fetchFn: okFetch(500, []), getToken: async () => 't' }), false);
    const failToken = async () => { throw new Error('no metadata'); };
    assert.equal(await enqueueCloudTask(job, { fetchFn: okFetch(200, []), getToken: failToken }), false);
  });

  await check('cloud-tasks mode failing after retries marks job FAILED and returns false', async () => {
    process.env.JOB_DISPATCH_MODE = 'cloud-tasks';
    const realFetch = globalThis.fetch;
    const urls: string[] = [];
    globalThis.fetch = (async (url: any) => {
      urls.push(String(url));
      if (String(url).includes('metadata.google.internal')) {
        return new Response(JSON.stringify({ access_token: 't' }), { status: 200 });
      }
      return new Response('{}', { status: 503 });
    }) as typeof fetch;
    const updates: any[][] = [];
    const realQuery = db.query.bind(db);
    const realTx = db.transaction;
    // The FAILED write and the unit return run in one transaction. Without NODE_ENV=test (the
    // offline CI job) the pool is not in mock mode, so route the transaction to the fake query.
    (db as any).query = async (sql: string, params: any[]) => {
      updates.push([sql, params]);
      if (/SET status = 'FAILED'/.test(sql)) return { rows: [{ id: params[0] }], rowCount: 1 };
      if (/entitlement_returned_at = CURRENT_TIMESTAMP/.test(sql)) {
        return { rows: [{ entitlement_source: 'razorpay', entitlement_order_id: 'order-1' }], rowCount: 1 };
      }
      return { rows: [], rowCount: 1 };
    };
    (db as any).transaction = async (work: any) => work((sql: string, p?: unknown[]) => (db as any).query(sql, p));
    try {
      assert.equal(await dispatchJobToWorker({ ...job, jobId: 'job-fail' }), false);
    } finally {
      globalThis.fetch = realFetch;
      (db as any).query = realQuery;
      (db as any).transaction = realTx;
    }
    assert.equal(urls.filter((u) => new URL(u).hostname === 'cloudtasks.googleapis.com').length, 3);
    assert.ok(!urls.some((u) => u.includes('/internal/jobs/dispatch')));
    assert.equal(updates.length, 3, 'FAILED write, unit-return marker, unit give-back');
    assert.match(updates[0][0], /status = 'FAILED'/);
    assert.deepEqual(updates[0][1], ['job-fail', 'Job queue unavailable after retries']);
    assert.match(updates[1][0], /entitlement_returned_at = CURRENT_TIMESTAMP/);
    assert.deepEqual(updates[1][1], ['job-fail']);
    assert.match(updates[2][0], /UPDATE razorpay_orders[\s\S]*entitlement_units_used - 1/);
    assert.deepEqual(updates[2][1], ['order-1']);
    assert.equal(directHits, 2, "the queue path sent nothing to the direct endpoint");
  });

  server.close();
  console.log(`\n===== RESULT: ${failures} failed =====`);
  process.exit(failures ? 1 : 0);
}

main().catch((err) => { console.error('[FAIL] suite crashed', err); process.exit(1); });

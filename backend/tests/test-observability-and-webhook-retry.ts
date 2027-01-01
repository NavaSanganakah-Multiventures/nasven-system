/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Integration Test: Observability & Webhook Delivery Reliability Suite
 * Verifies that:
 * 1. Every HTTP response carries a correlation id (X-Request-Id), generated or echoed.
 * 2. Prometheus metrics record request counters and latency histograms per route.
 * 3. /metrics is locked down (403 without METRICS_TOKEN, 200 with the bearer token).
 * 4. A transient webhook failure (5xx) is retried with backoff until success.
 * 5. A permanent failure (4xx) is NOT retried.
 * 6. Every attempt is logged with attempt number, delivery id and signature.
 *
 * Runs without an external database: NODE_ENV=test activates the in-memory
 * mock store, and the receiver is a local throwaway HTTP server.
 */

import http from 'node:http';
import { app } from '../services/core-api/src/index';
import { metrics } from '../services/core-api/src/core/observability/metrics.registry';
import { WebhookDispatcher } from '../services/core-api/src/modules/integrations/webhook.dispatcher';
import { checkCloudRunPreflight } from './test-core-cloud-run-preflight';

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

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

interface StubState {
  hits: number;
  bodies: string[];
  signatures: string[];
  attempts: string[];
  deliveries: string[];
}

function startStubReceiver(failTimes: number, failStatus = 500): Promise<{ port: number; state: StubState; close: () => Promise<void> }> {
  const state: StubState = { hits: 0, bodies: [], signatures: [], attempts: [], deliveries: [] };

  const server = http.createServer((req, res) => {
    const chunks: Buffer[] = [];
    req.on('data', (chunk) => chunks.push(chunk as Buffer));
    req.on('end', () => {
      state.hits++;
      state.bodies.push(Buffer.concat(chunks).toString('utf8'));
      state.signatures.push(String(req.headers['x-nasven-signature'] || ''));
      state.attempts.push(String(req.headers['x-nasven-attempt'] || ''));
      state.deliveries.push(String(req.headers['x-nasven-delivery'] || ''));
      res.statusCode = state.hits <= failTimes ? failStatus : 200;
      res.end(JSON.stringify({ received: state.hits }));
    });
  });

  return new Promise((resolve) => {
    server.listen(0, '127.0.0.1', () => {
      const address = server.address();
      const port = typeof address === 'object' && address ? address.port : 0;
      resolve({
        port,
        state,
        close: () => new Promise<void>((done) => server.close(() => done())),
      });
    });
  });
}

const buildWebhook = (port: number) =>
  ({
    id: 'wh_test_0001',
    org_id: '00000000-0000-0000-0000-000000000001',
    name: 'Stub Receiver',
    url: `http://127.0.0.1:${port}/hook`,
    secret: 'whsec_test_secret',
    events: ['invoice.created'],
    is_active: true,
    incoming_token: 'inc_test',
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  }) as any;

const buildEnvelope = (deliveryId: string) => ({
  id: deliveryId,
  event: 'invoice.created',
  orgId: '00000000-0000-0000-0000-000000000001',
  timestamp: new Date().toISOString(),
  data: { invoiceId: 'inv_test_1', amount: 4999 },
});

async function testHttpObservability() {
  console.log('--- 1. HTTP correlation id & metrics ---');
  metrics.reset();

  const first = await app.request('/health');
  const generatedId = first.headers.get('x-request-id');
  assert(!!generatedId && generatedId.length >= 16, 'X-Request-Id generated when absent', String(generatedId));

  const second = await app.request('/health', { headers: { 'x-request-id': 'corr-test-123' } });
  assert(
    second.headers.get('x-request-id') === 'corr-test-123',
    'Incoming X-Request-Id is propagated unchanged',
    String(second.headers.get('x-request-id'))
  );

  const rendered = metrics.render();
  assert(
    rendered.includes('nasven_http_requests_total'),
    'Request counter is registered in the registry'
  );
  assert(
    rendered.includes('nasven_http_request_duration_ms_bucket'),
    'Latency histogram buckets are exported'
  );
  assert(rendered.includes('route="/health"'), 'Metrics are labelled with the matched route pattern');
}

async function testMetricsLockdown() {
  console.log('\n--- 2. /metrics access control ---');
  delete process.env.METRICS_TOKEN;

  const blocked = await app.request('/metrics');
  assert(blocked.status === 403, 'Anonymous /metrics is rejected with 403', `status=${blocked.status}`);

  process.env.METRICS_TOKEN = 'metrics-test-token';
  const allowed = await app.request('/metrics', {
    headers: { authorization: 'Bearer metrics-test-token' },
  });
  const body = await allowed.text();
  assert(allowed.status === 200, 'Bearer METRICS_TOKEN unlocks /metrics', `status=${allowed.status}`);
  assert(body.includes('nasven_process_uptime_seconds'), 'Runtime gauges are exported on scrape');
  assert(body.includes('nasven_db_pool_connections'), 'PostgreSQL pool gauge is exported');

  const wrongToken = await app.request('/metrics', { headers: { authorization: 'Bearer nope' } });
  assert(wrongToken.status === 403, 'A wrong bearer token is rejected', `status=${wrongToken.status}`);

  delete process.env.METRICS_TOKEN;
}

async function testRetryOnTransientFailure() {
  console.log('\n--- 3. Webhook retry on transient 5xx ---');
  const receiver = await startStubReceiver(2, 500);
  try {
    const deliveryId = 'delivery-transient-1';
    const first = await WebhookDispatcher.deliver(buildWebhook(receiver.port), buildEnvelope(deliveryId), {
      maxAttempts: 3,
      retryInBackground: true,
    });

    assert(first && (first as any).attempt === 1, 'First attempt is logged with attempt = 1');
    assert((first as any).is_success === false, 'First attempt records the 500 failure');
    assert((first as any).delivery_id === deliveryId, 'Log row carries the shared delivery id');
    assert(!!(first as any).next_retry_at, 'A retry is scheduled (next_retry_at set)');

    // Wait for the two background retries (1s + 5s backoff, plus slack).
    for (let i = 0; i < 40 && receiver.state.hits < 3; i++) await sleep(250);

    assert(receiver.state.hits === 3, 'Receiver was hit exactly 3 times (initial + 2 retries)', `hits=${receiver.state.hits}`);
    assert(receiver.state.attempts[0] === '1/3' && receiver.state.attempts[2] === '3/3', 'X-Nasven-Attempt header tracks the attempt count', receiver.state.attempts.join(','));
    assert(
      receiver.state.deliveries.every((id) => id === deliveryId),
      'Every attempt reuses the same X-Nasven-Delivery id (receiver can de-duplicate)'
    );

    const expectedSignature = WebhookDispatcher.sign('whsec_test_secret', receiver.state.bodies[0]);
    assert(
      receiver.state.signatures[0] === `sha256=${expectedSignature}`,
      'HMAC SHA-256 signature is valid on every attempt'
    );
  } finally {
    await receiver.close();
  }
}

async function testNoRetryOnPermanentFailure() {
  console.log('\n--- 4. Webhook does NOT retry a 4xx contract error ---');
  const receiver = await startStubReceiver(10, 400);
  try {
    const log = await WebhookDispatcher.deliver(buildWebhook(receiver.port), buildEnvelope('delivery-permanent-1'), {
      maxAttempts: 3,
      retryInBackground: true,
    });

    await sleep(1500);
    assert(receiver.state.hits === 1, 'A 400 response is treated as final (single attempt)', `hits=${receiver.state.hits}`);
    assert((log as any).next_retry_at === null, 'No retry scheduled after a permanent failure');
    assert((log as any).max_attempts === 3, 'max_attempts is persisted for the audit trail');
  } finally {
    await receiver.close();
  }
}

async function run() {
  checkCloudRunPreflight();
  console.log('\n===== RUNNING OBSERVABILITY & WEBHOOK RELIABILITY SUITE =====\n');

  await testHttpObservability();
  await testMetricsLockdown();
  await testRetryOnTransientFailure();
  await testNoRetryOnPermanentFailure();

  console.log(`\n===== RESULT: ${passed} passed, ${failed} failed =====\n`);
  if (failed > 0) process.exit(1);
}

run().catch((err) => {
  console.error('[FATAL]', err);
  process.exit(1);
});

/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Regression (#976 review), real PostgreSQL twin of test-paid-report-tenant-mounted.ts.
 * Real mounted app (`index.ts`), real register/login/session/membership tables,
 * real system_jobs and media_files. Only payment-table reads and the storage
 * byte read are stubbed (no product catalogue or object store in the CI database).
 *
 * Runs only with USE_REAL_DB=true against the migrated disposable CI database.
 * Run: USE_REAL_DB=true NODE_ENV=test npx tsx backend/tests/test-paid-report-tenant-real-db.ts
 */
import { astrologyKey, claim, completeViaWorker, randomSha256, signedPost } from './job-callback-helper';
import assert from 'node:assert/strict';
import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';

const DEFAULT_ORG = '00000000-0000-0000-0000-000000000001';

async function main() {
  if (process.env.USE_REAL_DB !== 'true') {
    console.log('[SKIP] USE_REAL_DB is not true: PostgreSQL-only suite');
    return;
  }
  const { app } = await import('../services/core-api/src/index.ts');
  const { db } = await import('../services/core-api/src/core/db/pool.ts');
  const { CryptoEngine } = await import('../services/core-api/src/core/security/crypto.ts');
  const { env } = await import('../services/core-api/src/core/config/env.ts');
  const { storageAdapter } = await import('../services/core-api/src/core/adapters/storage.adapter.ts');

  // Stub heavy worker: accepts the authenticated dispatch like the real one (202) and records the job ids.
  // Core then leaves the job PENDING, and the helper plays the worker's claim and fenced callback.
  const dispatched: string[] = [];
  const stub: Server = createServer((req, res) => {
    const chunks: Buffer[] = [];
    req.on('data', (c) => chunks.push(c));
    req.on('end', () => {
      const authorised = req.url === '/internal/jobs/dispatch' && req.method === 'POST'
        && req.headers['x-internal-secret'] === env.INTERNAL_WORKER_SECRET;
      if (!authorised) { res.writeHead(403).end(); return; }
      dispatched.push(JSON.parse(Buffer.concat(chunks).toString('utf8')).jobId);
      res.writeHead(202, { 'Content-Type': 'application/json' }).end('{"accepted":true}');
    });
  });
  await new Promise<void>((resolve) => stub.listen(0, '127.0.0.1', resolve));
  const stubPort = (stub.address() as AddressInfo).port;
  const origWorkerUrl = env.PYTHON_WORKER_URL;
  env.PYTHON_WORKER_URL = `http://127.0.0.1:${stubPort}`;

  const stamp = Date.now();
  const json = { 'Content-Type': 'application/json' };
  async function newUser(label: string) {
    const email = `tenant.${label}.${stamp}@nasven.com`;
    const password = CryptoEngine.generateSecureToken(12) + 'aA1!';
    const reg = await app.request('/api/v1/auth/register', {
      method: 'POST', headers: json,
      body: JSON.stringify({ fullName: `Tenant ${label}`, email, password, orgName: `Tenant Org ${label} ${stamp}` }),
    });
    const regJson: any = await reg.json();
    assert.equal(reg.status, 201, `register ${label}`);
    const verify = await app.request('/api/v1/auth/verify-email', {
      method: 'POST', headers: json, body: JSON.stringify({ email, otp: regJson.data?.devOtp }),
    });
    assert.equal(verify.status, 200, `verify ${label}`);
    const login = await app.request('/api/v1/auth/login', { method: 'POST', headers: json, body: JSON.stringify({ email, password }) });
    const token: string = ((await login.json()) as any).data?.tokens?.accessToken;
    assert.ok(token, `login ${label}`);
    const claims = CryptoEngine.verifyAccessToken(token);
    return { token, password, ...claims };
  }
  const payer = await newUser('payer');
  const outsider = await newUser('outsider');
  const peer = await newUser('peer');
  assert.ok(payer.orgId && payer.orgId !== DEFAULT_ORG, 'payer has its own org');
  assert.notEqual(payer.orgId, outsider.orgId);
  // Same-org ordinary member: a real membership row in the payer's org, token bound to that org.
  await db.query(
    `INSERT INTO organization_members (org_id, user_id, role) VALUES ($1, $2, 'MEMBER') ON CONFLICT (org_id, user_id) DO UPDATE SET is_active = TRUE, role = 'MEMBER'`,
    [payer.orgId, peer.userId]
  );
  const peerToken = CryptoEngine.signAccessToken({ userId: peer.userId, email: peer.email, sessionId: peer.sessionId, orgId: payer.orgId, role: 'MEMBER' });

  const origQuery = db.query.bind(db);
  // Only the product catalogue is stubbed. Payments are REAL PAID razorpay_orders rows (migration 0115
  // gives each 2 report units), because createReportJob takes its unit on a transaction handle that a
  // db.query stub cannot reach. One payment = 2 PDFs: the payer has two payments (4 units) for the
  // 3 exports this suite keeps, the peer has exactly one (2 units) to prove the third export is refused.
  (db as any).query = async (sql: string, params?: unknown[]) => {
    if (sql.includes('FROM payment_products')) return { rows: [{ x: 1 }] };
    return origQuery(sql, params);
  };
  const addPaidOrder = async (user: string, org: string, label: string) =>
    (await origQuery(
      `INSERT INTO razorpay_orders (org_id, user_id, product_kind, product_ref, amount_paise, receipt, razorpay_order_id, status)
       VALUES ($1, $2, 'astrology_report', 'astro_deep_report', 49900, $3, $4, 'PAID') RETURNING id`,
      [org, user, `rc_${label}_${stamp}`, `order_${label}_${stamp}`]
    )).rows[0].id as string;
  const payerOrders = [await addPaidOrder(payer.userId, payer.orgId!, 'payer_a')];
  // A strictly later created_at keeps the oldest-first consumption order deterministic.
  await origQuery(`UPDATE razorpay_orders SET created_at = created_at - INTERVAL '1 minute' WHERE id = $1`, [payerOrders[0]]);
  payerOrders.push(await addPaidOrder(payer.userId, payer.orgId!, 'payer_b'));
  const peerOrder = await addPaidOrder(peer.userId, payer.orgId!, 'peer');
  const unitsOf = async (ids: string[]) =>
    (await origQuery('SELECT COALESCE(SUM(entitlement_units_used), 0)::int AS used FROM razorpay_orders WHERE id = ANY($1::uuid[])', [ids])).rows[0].used as number;
  (storageAdapter as any).getFile = async () => Buffer.from('%PDF-private');
  const bearer = (t: string) => ({ ...json, Authorization: `Bearer ${t}` });
  const exportPdf = (headers: Record<string, string>) => app.request('/api/v1/astrology/reports/deep', {
    method: 'POST', headers,
    body: JSON.stringify({ year: 1990, month: 5, day: 15, hour: 10, minute: 30, exportPdf: true }),
  });
  const pass = (m: string) => console.log(`[PASS] ${m}`);
  const setActive = (org: string, user: string, active: boolean) =>
    origQuery('UPDATE organization_members SET is_active = $3 WHERE org_id = $1 AND user_id = $2', [org, user, active]);

  try {
    // Paid export: job tenant is the payer's org, owner exact, never the default org.
    const res = await exportPdf(bearer(payer.token));
    const created: any = await res.json();
    assert.ok([202, 503].includes(res.status), `export ${res.status}`);
    assert.equal(res.status, 202, `worker stub accepts dispatch, got ${res.status}`);
    const jobId: string = created.data.jobId;
    assert.ok(dispatched.includes(jobId), 'stub worker received the dispatch');
    const job = (await origQuery('SELECT org_id, payload, status FROM system_jobs WHERE id = $1', [jobId])).rows[0];
    assert.equal(job.status, 'PENDING', 'accepted dispatch leaves the job PENDING');
    assert.equal(job.org_id, payer.orgId);
    assert.equal(job.payload.ownerUserId, payer.userId);
    assert.equal(await unitsOf(payerOrders), 1, 'first export took exactly one unit');
    pass('paid export: job in payer org with exact owner, one unit taken');

    // Real worker callback registers the media row for that owner and org.
    const cb = await completeViaWorker(app, jobId);
    assert.equal(cb.status, 200);
    const done = (await origQuery('SELECT output_file_id, status FROM system_jobs WHERE id = $1', [jobId])).rows[0];
    assert.equal(done.status, 'COMPLETED');
    const mediaRow = (await origQuery('SELECT org_id, uploaded_by, is_public FROM media_files WHERE id = $1', [done.output_file_id])).rows[0];
    assert.equal(mediaRow.org_id, payer.orgId);
    assert.equal(mediaRow.uploaded_by, payer.userId);
    assert.equal(mediaRow.is_public, false);
    pass('callback: media owned by the payer in the payer org');

    // Access matrix on the real storage route and status route.
    const file = `/api/v1/storage/files/${done.output_file_id}`;
    const status = `/api/v1/astrology/reports/${jobId}`;
    assert.equal((await app.request(file, { headers: bearer(payer.token) })).status, 200);
    assert.equal((await app.request(file, { headers: bearer(outsider.token) })).status, 403);
    assert.equal((await app.request(file, { headers: bearer(peerToken) })).status, 403);
    assert.equal((await app.request(status, { headers: bearer(payer.token) })).status, 200);
    assert.equal((await app.request(status, { headers: bearer(outsider.token) })).status, 403);
    assert.equal((await app.request(status, { headers: bearer(peerToken) })).status, 403);
    pass('owner 200; other org and same-org peer 403 on download and status');

    // Revoked membership closes every door at once.
    await setActive(payer.orgId!, payer.userId, false);
    for (const url of [file, status]) {
      const r = await app.request(url, { headers: bearer(payer.token) });
      assert.ok([401, 403].includes(r.status), `revoked on ${url}: ${r.status}`);
    }
    assert.equal((await exportPdf(bearer(payer.token))).status, 401); // session guard: MEMBERSHIP_REVOKED
    await setActive(payer.orgId!, payer.userId, true);
    pass('revoked membership: export, status and download refused');

    // API key (no org claim): resolves only when exactly one active membership exists.
    // Minting a key is a step-up action: the session must be freshly re-authenticated
    // (user_sessions.last_reauthenticated_at), otherwise the route answers 401 REAUTH_REQUIRED.
    const stale = await app.request('/api/v1/astrology/profile/api-key/regenerate', { method: 'POST', headers: bearer(payer.token) });
    assert.equal(stale.status, 401, 'regenerate without step-up must be refused');
    assert.equal(((await stale.json()) as any).error.code, 'REAUTH_REQUIRED');
    const reauth = await app.request('/api/v1/auth/security/reauthenticate', {
      method: 'POST', headers: bearer(payer.token), body: JSON.stringify({ password: payer.password }),
    });
    assert.equal(reauth.status, 200, `reauthenticate ${reauth.status}`);
    const regenRes = await app.request('/api/v1/astrology/profile/api-key/regenerate', { method: 'POST', headers: bearer(payer.token) });
    assert.equal(regenRes.status, 200, `regenerate api key ${regenRes.status}`);
    const regen: any = await regenRes.json();
    assert.equal(regen.success, true);
    const apiKey: string = regen.data.apiKey;
    assert.ok(typeof apiKey === 'string' && apiKey.length > 0, 'regenerate returns plaintext apiKey once');
    const active = (await origQuery('SELECT org_id FROM organization_members WHERE user_id = $1 AND is_active = TRUE', [payer.userId])).rows;
    const viaKey = await exportPdf({ ...json, 'x-api-key': apiKey });
    if (active.length === 1) {
      assert.ok([202, 503].includes(viaKey.status));
      const d: any = await viaKey.json();
      const j = (await origQuery('SELECT org_id FROM system_jobs WHERE id = $1', [d.data.jobId])).rows[0];
      assert.equal(j.org_id, payer.orgId);
    } else {
      assert.equal(viaKey.status, 403);
    }
    await origQuery(`INSERT INTO organization_members (org_id, user_id, role) VALUES ($1, $2, 'MEMBER') ON CONFLICT (org_id, user_id) DO UPDATE SET is_active = TRUE`, [outsider.orgId, payer.userId]);
    await setActive(payer.orgId!, payer.userId, true);
    const ambiguous = await exportPdf({ ...json, 'x-api-key': apiKey });
    assert.equal(ambiguous.status, 403);
    assert.equal(((await ambiguous.json()) as any).error.code, 'TENANT_UNRESOLVED');
    pass('API key: single org resolves, several orgs fail closed');

    // Forged headers and the generic jobs API.
    const forged = await exportPdf({ ...bearer(payer.token), 'x-org-id': DEFAULT_ORG });
    const f: any = await forged.json();
    assert.equal((await origQuery('SELECT org_id FROM system_jobs WHERE id = $1', [f.data.jobId])).rows[0].org_id, payer.orgId);
    const generic = await app.request('/api/v1/jobs/dispatch', {
      method: 'POST', headers: bearer(payer.token),
      body: JSON.stringify({ jobType: 'ASTROLOGY_DEEP_REPORT', payload: {} }),
    });
    assert.equal(generic.status, 400);
    pass('forged org header ignored; generic jobs API refuses ASTROLOGY_DEEP_REPORT');

    // One payment = 2 PDFs: the peer's single order serves two exports, the third is refused with no job.
    const peerExport = () => exportPdf(bearer(peerToken));
    assert.equal((await peerExport()).status, 202, 'peer 1st PDF');
    assert.equal((await peerExport()).status, 202, 'peer 2nd PDF');
    const peerJobs = async () => (await origQuery(`SELECT COUNT(*)::int AS n FROM system_jobs WHERE org_id = $1 AND payload->>'ownerUserId' = $2`, [payer.orgId, peer.userId])).rows[0].n;
    const peerBefore = await peerJobs();
    const third = await peerExport();
    assert.equal(third.status, 402, 'peer 3rd PDF on one payment');
    const thirdBody: any = await third.json();
    assert.equal(thirdBody.error.code, 'PAYMENT_REQUIRED');
    assert.equal(thirdBody.error.reason, 'REPORT_UNITS_EXHAUSTED');
    assert.equal(await peerJobs(), peerBefore, 'no job for the refused third export');
    assert.equal(await unitsOf([peerOrder]), 2);
    pass('one payment gives 2 PDFs: third export on the same order is 402 REPORT_UNITS_EXHAUSTED');

    // Worker down: the job is FAILED and stays FAILED. Claim and callback are refused (fencing is not relaxed).
    stub.closeAllConnections();
    await new Promise<void>((resolve) => stub.close(() => resolve()));
    const downRes = await exportPdf(bearer(payer.token));
    const down: any = await downRes.json();
    assert.equal(downRes.status, 503);
    assert.equal(down.error.code, 'WORKER_UNAVAILABLE');
    const failedId: string = down.data.jobId;
    assert.equal((await origQuery('SELECT status FROM system_jobs WHERE id = $1', [failedId])).rows[0].status, 'FAILED');
    // The FAILED job gives its unit back, exactly once: the units still taken equal the payer's jobs that kept theirs.
    const kept = (await origQuery(
      `SELECT COUNT(*)::int AS n FROM system_jobs WHERE payload->>'ownerUserId' = $1 AND entitlement_order_id IS NOT NULL AND entitlement_returned_at IS NULL`,
      [payer.userId]
    )).rows[0].n;
    assert.ok(kept >= 2 && kept <= 3, `payer kept ${kept} units`);
    assert.equal(await unitsOf(payerOrders), kept, 'dispatch failure returned its unit');
    assert.ok((await origQuery('SELECT entitlement_returned_at FROM system_jobs WHERE id = $1', [failedId])).rows[0].entitlement_returned_at, 'return marker set');
    const late = await claim(app, failedId);
    assert.equal(late.body.state, 'FAILED', 'claim on a FAILED job is not granted');
    const forgedCb = await signedPost(app, 'callback', {
      jobId: failedId, status: 'COMPLETED', claimToken: 'forged', attempt: 1, outputFileId: null, errorMessage: null,
      result: { file_name: 'x.pdf', file_size: 1, storage_key: astrologyKey(failedId, 1), sha256: randomSha256() },
    }, 'forged');
    assert.notEqual(forgedCb.status, 200, 'callback on a FAILED job is refused');
    const still = (await origQuery('SELECT status, output_file_id FROM system_jobs WHERE id = $1', [failedId])).rows[0];
    assert.equal(still.status, 'FAILED');
    assert.equal(still.output_file_id, null);
    pass('worker down: job FAILED, claim and callback refused');

    // Unpaid or refunded: 402, no new job.
    await origQuery('UPDATE razorpay_orders SET refunded_at = CURRENT_TIMESTAMP WHERE id = ANY($1::uuid[])', [payerOrders]);
    const count = async () => (await origQuery('SELECT COUNT(*)::int AS n FROM system_jobs WHERE org_id = $1', [payer.orgId])).rows[0].n;
    const before = await count();
    assert.equal((await exportPdf(bearer(payer.token))).status, 402);
    assert.equal(await count(), before);
    pass('unpaid/refunded: 402 and no job');
  } finally {
    env.PYTHON_WORKER_URL = origWorkerUrl;
    stub.close();
    (db as any).query = origQuery;
  }
}
main().then(() => process.exit(0)).catch((e) => { console.error(e); process.exit(1); });

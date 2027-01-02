/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Regression (#977 reviews): every job producer goes through createReportJob().
 * REAL mounted jobs and astrology routers with their REAL auth middleware; only the
 * database is an in-memory model (it honours the owner/org filters present in the SQL).
 *
 * Covers: generic-route payment bypass, spelling variants of paid types, client
 * public/owner flags, quota on the paid route, owner-bound list/status DTO
 * (A owner, B same org, C other org, revoked member, API key without org,
 * DB superadmin), lock-before-count-before-insert order, outputFileId owner check.
 *
 * Run: NODE_ENV=test npx tsx backend/tests/test-job-create-mounted.ts
 * The PostgreSQL twin for concurrency is test-job-quota-concurrency.ts (CI only).
 */
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';

type Member = { org: string; user: string; active: boolean };

// Random UUIDs and ISO timestamps can contain "1990" by chance; strip them so the
// PII check stays strict (year, place, payload/result keys, download_url) without flaking.
const PII = /1990|Bhopal|download_url|payload|result/;
const scrubIds = (v: unknown): string =>
  JSON.stringify(v)
    .replace(/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/gi, '<uuid>')
    .replace(/\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d+)?Z/g, '<ts>');

async function main() {
  const { Hono } = await import('hono');
  const { db } = await import('../services/core-api/src/core/db/pool.ts');
  const { CryptoEngine } = await import('../services/core-api/src/core/security/crypto.ts');
  const { jobsRouter } = await import('../services/core-api/src/modules/jobs/jobs.routes.ts');
  const { astrologyRouter } = await import('../services/core-api/src/modules/astrology/astrology.routes.ts');
  const { createReportJob } = await import('../services/core-api/src/modules/jobs/jobs.create.ts');
  const { normalizeJobType } = await import('../services/core-api/src/modules/jobs/jobs.policy.ts');
  const { finalizeWorkerCallback } = await import('../services/core-api/src/modules/jobs/jobs.callback.ts');

  const ids = () => randomUUID();
  const [orgA, orgC] = [ids(), ids()];
  const U = { a: ids(), b: ids(), c: ids(), revoked: ids(), sup: ids(), unpaid: ids(), loner: ids() };
  const members: Member[] = [
    { org: orgA, user: U.a, active: true },
    { org: orgA, user: U.b, active: true },
    { org: orgC, user: U.c, active: true },
    { org: orgA, user: U.revoked, active: true },
    { org: orgA, user: U.unpaid, active: true },
    { org: orgC, user: U.sup, active: true },
    { org: orgA, user: U.loner, active: true },
    { org: orgC, user: U.loner, active: true },
  ];
  const paid = new Set([U.a, U.b]);
  const jobs: any[] = [];
  const sessions = new Set<string>();
  const sqlLog: string[] = [];
  const active = (org: string, user: string) => members.some((m) => m.org === org && m.user === user && m.active);

  (db as any).query = async (sql: string, p: any[] = []) => {
    const q = sql.replace(/\s+/g, ' ');
    sqlLog.push(q);
    if (q.includes('FROM user_sessions')) {
      return { rows: sessions.has(p[0]) ? [{ last_active_at: new Date(), expires_at: new Date(Date.now() + 864e5), created_at: new Date() }] : [] };
    }
    if (q.includes('is_superadmin FROM users')) return { rows: [{ is_superadmin: p[0] === U.sup }] };
    if (q.includes('SELECT id FROM users')) return { rows: [{ id: p[0] }] };
    if (q.includes('FROM organization_members')) {
      if (q.startsWith('SELECT org_id FROM')) {
        return { rows: members.filter((m) => m.user === p[0] && m.active).slice(0, 2).map((m) => ({ org_id: m.org })) };
      }
      const [org, user] = q.includes('WHERE org_id = $1 AND user_id = $2') ? [p[0], p[1]] : [p[1], p[0]];
      return { rows: active(org, user) ? [{ id: 'm', role: 'MEMBER' }] : [] };
    }
    if (q.includes('FROM astrology_plans')) return { rows: [] };
    if (q.includes('FROM astrology_api_usage')) return { rows: [{ count: '0' }] };
    if (q.includes('FROM payment_products')) return { rows: [{ x: 1 }] };
    if (q.includes('FROM razorpay_orders')) return { rows: paid.has(p[0]) ? [{ id: 'o' }] : [] };
    if (q.startsWith('UPDATE razorpay_orders') && q.includes('+ 1')) return { rows: [{ id: 'o' }] };
    if (q.includes('pg_advisory_xact_lock')) return { rows: [] };
    if (q.includes('INSERT INTO system_jobs')) {
      const job = { id: ids(), org_id: p[0], job_type: p[1], payload: JSON.parse(p[2]), status: 'PENDING', result: { secret: 'birth' }, created_at: new Date(), updated_at: new Date(), output_file_id: ids() };
      jobs.push(job);
      return { rows: [job] };
    }
    if (q.includes('FROM system_jobs WHERE org_id = $1 AND job_type = ANY')) {
      const mine = jobs.filter((j) => j.org_id === p[0] && ['PENDING', 'PROCESSING'].includes(j.status));
      return { rows: [{ user_active: mine.filter((j) => j.payload.ownerUserId === p[1]).length, org_active: mine.length, user_hour: 0, org_hour: 0 }] };
    }
    if (q.includes('FROM system_jobs')) {
      const byOwner = q.includes("payload->>'ownerUserId' = $");
      const byOrg = q.includes('org_id = $');
      const ownerIdx = q.includes('WHERE id = $1') ? 2 : 1;
      const orgIdx = q.includes('WHERE id = $1') ? 1 : 0;
      const rows = jobs
        .filter((j) => (q.includes('WHERE id = $1') ? j.id === p[0] : true))
        .filter((j) => !byOrg || j.org_id === p[orgIdx])
        .filter((j) => !byOwner || j.payload.ownerUserId === p[ownerIdx])
        .map((j) => ({ id: j.id, job_type: j.job_type, status: j.status, created_at: j.created_at, updated_at: j.updated_at, output_file_id: j.output_file_id, owner_user_id: j.payload.ownerUserId ?? null }));
      return { rows };
    }
    return { rows: [] };
  };
  let fetchCalls = 0;
  globalThis.fetch = (async () => { fetchCalls++; throw new Error('connect ECONNREFUSED'); }) as typeof fetch;

  const token = (user: string, org?: string) => {
    const sessionId = ids();
    sessions.add(sessionId);
    return CryptoEngine.signAccessToken({ userId: user, email: `${user}@example.test`, sessionId, orgId: org, role: 'MEMBER', isSuperAdmin: user === U.sup });
  };
  const h = (user: string, org?: string) => ({ Authorization: `Bearer ${token(user, org)}`, 'Content-Type': 'application/json' });
  const app = new Hono<any>();
  app.route('/api/v1/jobs', jobsRouter);
  app.route('/api/v1/astrology', astrologyRouter);
  const dispatch = (headers: Record<string, string>, jobType: string, payload: unknown = {}) =>
    app.request('/api/v1/jobs/dispatch', { method: 'POST', headers, body: JSON.stringify({ jobType, payload }) });
  const json = async (r: Response) => (await r.json()) as any;
  const pass = (m: string) => console.log(`[PASS] ${m}`);

  // 1. Generic route: no astrology/paid type in any spelling, paid or not, creates a job or calls the queue.
  const variants = ['ASTROLOGY_REPORT', 'ASTROLOGY_DEEP_REPORT', 'astrology_report', ' Astrology_Deep_Report ', 'ASTROLOGY_REPORT\n',
    'ＡＳＴＲＯＬＯＧＹ_ＤＥＥＰ_ＲＥＰＯＲＴ', 'ASTROLOGY-REPORT', 'ASTROLOGY_REPORT\u200b', 'PDF_REPORT/ASTROLOGY_REPORT', 'deep_report'];
  for (const who of [U.unpaid, U.a]) {
    for (const t of variants) {
      const r = await dispatch(h(who, orgA), t);
      assert.equal(r.status, 400, `${JSON.stringify(t)} by ${who === U.a ? 'paid' : 'unpaid'} user`);
    }
  }
  assert.equal(jobs.length, 0);
  assert.equal(fetchCalls, 0, 'no worker/queue call');
  assert.equal(normalizeJobType(' pdf_report '), 'PDF_REPORT');
  assert.equal(normalizeJobType('ASTROLOGY_REPORT'), null);
  pass('generic route rejects every astrology spelling, no row, no queue call');

  // 2. Defence in depth: even without the allowlist the shared producer enforces payment.
  const direct = await createReportJob({ jobType: 'ASTROLOGY_DEEP_REPORT', payload: {}, userId: U.unpaid, claimedOrgId: orgA, superAdmin: false });
  assert.equal(direct.ok, false);
  assert.equal((direct as any).status, 402);
  assert.equal(jobs.length, 0);
  assert.equal(fetchCalls, 0);
  const paidDirect = await createReportJob({ jobType: 'ASTROLOGY_DEEP_REPORT', payload: { isPublicReport: true }, userId: U.a, claimedOrgId: orgA, superAdmin: false });
  assert.equal(paidDirect.ok, true);
  assert.equal(jobs[0].payload.isPublicReport, false);
  assert.equal((await createReportJob({ jobType: 'PDF_REPORT', payload: {}, userId: null, claimedOrgId: orgA, superAdmin: false }) as any).status, 401);
  assert.equal((await createReportJob({ jobType: 'PDF_REPORT', payload: {}, userId: U.c, claimedOrgId: orgA, superAdmin: false }) as any).status, 403);
  pass('createReportJob: unpaid 402, paid ok and private, no owner 401, foreign tenant 403');
  jobs.length = 0;

  // 3. Malicious owner/public flags on the generic route are ignored.
  const evil = { isPublicReport: true, is_public: true, public: true, IsPublic: 'yes', ownerUserId: U.c, invoiceId: 'I1' };
  let r = await dispatch(h(U.a, orgA), 'PDF_REPORT', evil);
  assert.equal(r.status, 503); // worker down in this test, the row is still created
  const stored = jobs[jobs.length - 1].payload;
  assert.equal(stored.ownerUserId, U.a);
  assert.equal(stored.isPublicReport, false);
  assert.ok(!('is_public' in stored) && !('public' in stored) && !('IsPublic' in stored));
  assert.equal(stored.invoiceId, 'I1');
  pass('client public flags and owner are ignored; server sets owner and private');

  // 4. Quota applies to the paid astrology route too (it used to bypass it).
  jobs.length = 0;
  process.env.JOB_QUOTA_USER_ACTIVE = '2';
  const exportPdf = (headers: Record<string, string>) => app.request('/api/v1/astrology/reports/deep', {
    method: 'POST', headers, body: JSON.stringify({ year: 1990, month: 5, day: 15, hour: 10, minute: 30, exportPdf: true }),
  });
  const statuses: number[] = [];
  for (let i = 0; i < 3; i++) statuses.push((await exportPdf(h(U.b, orgA))).status);
  assert.deepEqual(statuses.slice(0, 2).map((s) => [202, 503].includes(s)), [true, true]);
  assert.equal(statuses[2], 429);
  assert.equal(jobs.filter((j) => j.payload.ownerUserId === U.b).length, 2);
  assert.equal(jobs[0].job_type, 'ASTROLOGY_DEEP_REPORT');
  delete process.env.JOB_QUOTA_USER_ACTIVE;
  pass('paid route: third request over limit 2 gets 429, exactly 2 rows');

  // 5. Quota count and insert share one transaction behind the advisory lock, in that order.
  const order: string[] = [];
  await createReportJob({ jobType: 'PDF_REPORT', payload: {}, userId: U.a, claimedOrgId: orgA, superAdmin: false }, {
    transaction: async (work) => work(async (sql) => {
      order.push(/pg_advisory_xact_lock/.test(sql) ? 'lock' : /INSERT INTO system_jobs/.test(sql) ? 'insert' : /COUNT/.test(sql) ? 'count' : 'other');
      return { rows: [{ id: 'x' }], rowCount: 1, command: '' } as any;
    }),
    dispatch: async () => true,
  });
  assert.deepEqual(order, ['lock', 'count', 'insert']);
  pass('lock -> count -> insert in one transaction');

  // 6. Owner-bound list and status with a PII-free DTO.
  jobs.length = 0;
  const mk = (org: string, owner: string | null, type = 'PDF_REPORT') => {
    const job = { id: ids(), org_id: org, job_type: type, payload: owner ? { ownerUserId: owner, dob: '1990-05-15', place: 'Bhopal' } : { dob: '1990-05-15' }, status: 'COMPLETED', result: { download_url: '/x' }, created_at: new Date(), updated_at: new Date(), output_file_id: ids() };
    jobs.push(job);
    return job;
  };
  const jobA = mk(orgA, U.a, 'ASTROLOGY_DEEP_REPORT');
  const legacy = mk(orgA, null);
  const get = (id: string, headers: Record<string, string>) => app.request(`/api/v1/jobs/${id}`, { headers });
  const list = (headers: Record<string, string>) => app.request('/api/v1/jobs', { headers });

  let res = await get(jobA.id, h(U.a, orgA));
  let body = await json(res);
  assert.equal(res.status, 200);
  assert.deepEqual(Object.keys(body.data).sort(), ['createdAt', 'id', 'outputFileId', 'status', 'type', 'updatedAt']);
  assert.equal(body.data.outputFileId, jobA.output_file_id);
  assert.ok(!PII.test(scrubIds(body)), 'no PII');
  assert.equal((await get(jobA.id, h(U.b, orgA))).status, 404, 'same-org peer');
  assert.equal((await get(jobA.id, h(U.c, orgC))).status, 404, 'other org');
  assert.equal((await get(legacy.id, h(U.a, orgA))).status, 404, 'ownerless legacy job fails closed');
  assert.equal((await get('not-a-uuid', h(U.a, orgA))).status, 404);
  res = await list(h(U.a, orgA));
  body = await json(res);
  assert.deepEqual(body.data.map((d: any) => d.id), [jobA.id]);
  assert.ok(!PII.test(scrubIds(body)));
  assert.deepEqual((await json(await list(h(U.b, orgA)))).data, [], 'peer sees nothing');
  assert.deepEqual((await json(await list(h(U.c, orgC)))).data, []);
  // Revoked member: session guard refuses the token, and the handler re-checks membership.
  const revokedHeaders = h(U.revoked, orgA);
  members.find((m) => m.user === U.revoked)!.active = false;
  assert.ok([401, 403].includes((await list(revokedHeaders)).status));
  assert.ok([401, 403, 404].includes((await get(jobA.id, revokedHeaders)).status));
  // Token without an org (API-key style principal): no list, no status.
  assert.equal((await list(h(U.loner))).status, 403);
  assert.equal((await get(jobA.id, h(U.loner))).status, 404);
  // DB superadmin: sees all, still DTO only, output id only for own jobs.
  body = await json(await list(h(U.sup, orgC)));
  assert.equal(body.data.length, 2);
  assert.ok(body.data.every((d: any) => d.outputFileId === null));
  assert.ok(!PII.test(scrubIds(body)));
  pass('list/status: owner only, DTO without payload/result/PII, others 404/403, superadmin DTO only');

  // 7. outputFileId must be uploaded by the job owner, not just be in the org.
  const owner = U.a;
  const fakeTx = (mediaUploader: string) => async (work: any) => work(async (sql: string, p: any[]) => {
    if (sql.includes('FROM system_jobs')) return { rows: [{ id: 'j', org_id: orgA, job_type: 'PDF_REPORT', status: 'PENDING', payload: { ownerUserId: owner }, claim_token: 'c'.repeat(64), attempt: 1 }] };
    if (sql.includes('FROM media_files')) {
      return { rows: sql.includes('uploaded_by') && p[2] === mediaUploader && p[3] === KEY ? [{ id: p[0] }] : sql.includes('uploaded_by') ? [] : [{ id: p[0] }] };
    }
    if (sql.startsWith('UPDATE system_jobs')) return { rows: [{ id: 'j', status: p[0], output_file_id: p[2] }] };
    return { rows: [] };
  });
  const KEY = 'private/invoices/invoice_I1_j_a1.pdf';
  const result = { file_name: 'invoice_I1_j_a1.pdf', file_size: 3, storage_key: KEY, sha256: 'a'.repeat(64) };
  const cb = { jobId: 'j', status: 'COMPLETED' as const, result, outputFileId: ids(), errorMessage: null, claimToken: 'c'.repeat(64), attempt: 1 };
  const okJob = await finalizeWorkerCallback(fakeTx(owner) as any, cb);
  assert.equal(okJob.status, 'COMPLETED');
  await assert.rejects(finalizeWorkerCallback(fakeTx(U.b) as any, cb), /not found in job organization/);
  pass('callback outputFileId: owner match required');
}

main().then(() => process.exit(0)).catch((err) => { console.error(err); process.exit(1); });

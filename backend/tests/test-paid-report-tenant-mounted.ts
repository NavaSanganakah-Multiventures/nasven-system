/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Regression (#976 review): the REAL mounted astrology router and its REAL
 * astrologyAuthMiddleware (Bearer + x-api-key) decide the paid report's owner
 * and tenant. Nothing injects `c.set('user')`. Only the database is an
 * in-memory model of users, sessions, memberships, payments, jobs and media.
 *
 * Matrix: paid/unpaid, refunded, revoked membership, same-org peer, other org,
 * default-org fallback, API key (single/multi/no org), forged headers,
 * JWT-claim superadmin, callback owner binding, storage download.
 *
 * Run: NODE_ENV=test npx tsx backend/tests/test-paid-report-tenant-mounted.ts
 * The PostgreSQL twin is test-paid-report-tenant-real-db.ts (CI only).
 */
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';

const DEFAULT_ORG = '00000000-0000-0000-0000-000000000001';
type Member = { org: string; user: string; role: string; active: boolean };

async function main() {
  const { Hono } = await import('hono');
  const { db } = await import('../services/core-api/src/core/db/pool.ts');
  const { CryptoEngine } = await import('../services/core-api/src/core/security/crypto.ts');
  const { astrologyRouter } = await import('../services/core-api/src/modules/astrology/astrology.routes.ts');
  const { hashApiKey } = await import('../services/core-api/src/modules/astrology/usage.service.ts');
  const { StorageController } = await import('../services/core-api/src/modules/storage/storage.controller.ts');
  const { storageAdapter } = await import('../services/core-api/src/core/adapters/storage.adapter.ts');
  const { finalizeWorkerCallback } = await import('../services/core-api/src/modules/jobs/jobs.callback.ts');
  const { validateJobDispatch } = await import('../services/core-api/src/modules/jobs/jobs.policy.ts');

  const ids = () => randomUUID();
  const [orgA, orgB, orgC] = [ids(), ids(), ids()];
  const U = { payer: ids(), peer: ids(), aAdmin: ids(), dAdmin: ids(), unpaid: ids(), spent: ids(), multi: ids(), sup: ids(), fakeSup: ids(), lone: ids() };
  const members: Member[] = [
    { org: orgA, user: U.aAdmin, role: 'ADMIN', active: true },
    { org: orgA, user: U.peer, role: 'MEMBER', active: true }, // first member of org A
    { org: orgB, user: U.payer, role: 'MEMBER', active: true },
    { org: orgB, user: U.peer, role: 'MEMBER', active: true },
    { org: orgB, user: U.unpaid, role: 'MEMBER', active: true },
    { org: orgB, user: U.spent, role: 'MEMBER', active: true },
    { org: DEFAULT_ORG, user: U.dAdmin, role: 'ADMIN', active: true },
    { org: orgA, user: U.multi, role: 'MEMBER', active: true },
    { org: orgB, user: U.multi, role: 'MEMBER', active: true },
    { org: orgC, user: U.sup, role: 'MEMBER', active: true },
    { org: orgC, user: U.fakeSup, role: 'MEMBER', active: true },
  ];
  const superDb = new Set([U.sup]);
  const paid = new Set([U.payer, U.multi, U.peer, U.lone, U.fakeSup, U.spent]);
  const spent = new Set([U.spent]); // paid, but both report units used
  const keys = new Map<string, string>(); // api key hash -> user
  const jobs: any[] = [];
  const media: any[] = [];
  const sessions = new Set<string>();
  const find = (org: string, user: string) => members.find((m) => m.org === org && m.user === user && m.active);

  const origQuery = db.query.bind(db);
  (db as any).query = async (sql: string, p: any[] = []) => {
    const q = sql.replace(/\s+/g, ' ');
    if (q.includes('FROM user_sessions')) {
      return { rows: sessions.has(p[0]) ? [{ last_active_at: new Date(), expires_at: new Date(Date.now() + 864e5), created_at: new Date() }] : [] };
    }
    if (q.includes('is_superadmin FROM users')) return { rows: [{ is_superadmin: superDb.has(p[0]) }] };
    if (q.includes('SELECT id FROM users')) return { rows: [{ id: p[0] }] };
    if (q.includes('FROM organization_members')) {
      if (q.startsWith('SELECT org_id FROM')) {
        return { rows: members.filter((m) => m.user === p[0] && m.active).slice(0, 2).map((m) => ({ org_id: m.org })) };
      }
      const [org, user] = q.includes('WHERE org_id = $1 AND user_id = $2') ? [p[0], p[1]] : [p[1], p[0]];
      const m = find(org, user);
      return { rows: m ? [{ id: 'm', role: m.role }] : [] };
    }
    if (q.includes('FROM astrology_api_keys ak')) {
      const user = keys.get(p[0]);
      return { rows: user ? [{ id: 'k1', user_id: user, status: 'active', plan_type: 'free' }] : [] };
    }
    if (q.includes('FROM astrology_api_keys')) return { rows: [] };
    if (q.includes('INSERT INTO astrology_api_keys')) return { rows: [{ id: 'k2' }] };
    if (q.includes('FROM astrology_plans')) return { rows: [] };
    if (q.includes('FROM astrology_api_usage')) return { rows: [{ count: '0' }] };
    if (q.includes('FROM payment_products')) return { rows: [{ x: 1 }] };
    if (q.includes('FROM razorpay_orders')) return { rows: paid.has(p[0]) ? [{ id: spent.has(p[0]) ? 'spent' : 'o', created_at: new Date() }] : [] };
    if (q.startsWith('UPDATE razorpay_orders') && q.includes('+ 1')) return { rows: p[0] === 'spent' ? [] : [{ id: 'o' }] };
    if (q.includes('INSERT INTO system_jobs')) {
      const job = { id: ids(), org_id: p[0], job_type: p[1], payload: JSON.parse(p[2]), status: 'PENDING', result: {} };
      jobs.push(job);
      return { rows: [job] };
    }
    if (q.includes('FROM system_jobs WHERE id = $1 AND job_type')) {
      const j = jobs.find((x) => x.id === p[0]);
      return { rows: j ? [j] : [] };
    }
    if (q.includes('FROM media_files')) {
      const m = media.find((x) => x.id === p[0]);
      return { rows: m ? [m] : [] };
    }
    return { rows: [] };
  };
  const origFetch = globalThis.fetch;
  globalThis.fetch = (async () => { throw new Error('connect ECONNREFUSED'); }) as typeof fetch;
  (storageAdapter as any).getFile = async () => Buffer.from('%PDF-private');

  const token = (user: string, org?: string) => {
    const sessionId = ids();
    sessions.add(sessionId);
    return CryptoEngine.signAccessToken({ userId: user, email: `${user}@example.test`, sessionId, orgId: org, role: 'MEMBER', isSuperAdmin: user === U.fakeSup });
  };
  const app = new Hono<any>();
  app.route('/api/v1/astrology', astrologyRouter);
  app.use('/vault/*', async (c, next) => {
    const t = CryptoEngine.verifyAccessToken((c.req.header('Authorization') || '').split(' ')[1]);
    c.set('user', { userId: t.userId, orgId: t.orgId, role: t.role, isSuperAdmin: t.isSuperAdmin });
    await next();
  });
  app.get('/vault/files/:file_id', StorageController.getPrivateFile);

  const exportPdf = (headers: Record<string, string>) => app.request('/api/v1/astrology/reports/deep', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...headers },
    body: JSON.stringify({ year: 1990, month: 5, day: 15, hour: 10, minute: 30, exportPdf: true }),
  });
  const bearer = (user: string, org?: string) => ({ Authorization: `Bearer ${token(user, org)}` });
  const body = async (r: Response) => (await r.json()) as any;
  const pass = (m: string) => console.log(`[PASS] ${m}`);

  try {
    // 1. Paid payer in org B: job tenant and owner come from the verified principal.
    let r = await exportPdf(bearer(U.payer, orgB));
    assert.ok([202, 503].includes(r.status), `paid export status ${r.status}`);
    const jobB = jobs[jobs.length - 1];
    assert.equal(jobB.org_id, orgB);
    assert.equal(jobB.payload.ownerUserId, U.payer);
    assert.equal(jobB.payload.isPublicReport, false);
    pass('paid org-B payer: job in org B, exact owner, private');

    // 2. Forged headers cannot choose tenant or owner.
    await exportPdf({ ...bearer(U.payer, orgB), 'x-org-id': DEFAULT_ORG, 'x-user-id': U.aAdmin, 'x-forwarded-user': U.aAdmin });
    assert.equal(jobs[jobs.length - 1].org_id, orgB);
    assert.equal(jobs[jobs.length - 1].payload.ownerUserId, U.payer);
    pass('forged org/user headers ignored');

    // 3. Unpaid and refunded: 402, no job.
    const before = jobs.length;
    assert.equal((await exportPdf(bearer(U.unpaid, orgB))).status, 402);
    paid.delete(U.payer); // refund/revoke: entitlement filter no longer matches
    assert.equal((await exportPdf(bearer(U.payer, orgB))).status, 402);
    paid.add(U.payer);
    assert.equal(jobs.length, before);
    pass('unpaid and refunded payer refused with 402, no job');

    // 3b. Paid but both units used: still 402 PAYMENT_REQUIRED, plus an additive machine-readable reason.
    const exhausted = await exportPdf(bearer(U.spent, orgB));
    assert.equal(exhausted.status, 402);
    const exBody = await body(exhausted);
    assert.equal(exBody.success, false);
    assert.equal(exBody.error.code, 'PAYMENT_REQUIRED', 'code unchanged');
    assert.equal(exBody.error.reason, 'REPORT_UNITS_EXHAUSTED');
    assert.ok(/[a-z]/.test(exBody.error.message) && /[\u0900-\u097F]/.test(exBody.error.message), 'message has Hindi and English');
    assert.equal(jobs.length, before);
    assert.equal((await body(await exportPdf(bearer(U.unpaid, orgB)))).error.reason, undefined, 'never paid: no reason');
    pass('exhausted units: 402 PAYMENT_REQUIRED + reason REPORT_UNITS_EXHAUSTED; never paid has no reason');

    // 4. Token org the user is not a member of / revoked membership.
    r = await exportPdf(bearer(U.payer, orgA));
    assert.equal(r.status, 401); // session guard: MEMBERSHIP_REVOKED
    members.find((m) => m.org === orgB && m.user === U.payer)!.active = false;
    r = await exportPdf(bearer(U.payer, orgB));
    assert.equal(r.status, 401);
    assert.equal((await body(r)).error.code, 'MEMBERSHIP_REVOKED');
    r = await exportPdf(bearer(U.payer)); // token without org claim, no active membership
    assert.equal(r.status, 403);
    assert.equal((await body(r)).error.code, 'TENANT_UNRESOLVED');
    members.find((m) => m.org === orgB && m.user === U.payer)!.active = true;
    assert.equal(jobs.length, before);
    pass('foreign-org claim, revoked membership, no membership: refused, no job');

    // 5. API key: exactly one active membership resolves; several or none fail closed.
    const key = (user: string) => { const k = `k-${ids()}`; keys.set(hashApiKey(k), user); return { 'x-api-key': k }; };
    r = await exportPdf(key(U.payer));
    assert.ok([202, 503].includes(r.status));
    assert.equal(jobs[jobs.length - 1].org_id, orgB);
    r = await exportPdf(key(U.multi));
    assert.equal(r.status, 403);
    assert.equal((await body(r)).error.code, 'TENANT_UNRESOLVED');
    r = await exportPdf(key(U.lone));
    assert.equal(r.status, 403);
    assert.ok(jobs.every((j) => j.org_id !== DEFAULT_ORG), 'no job ever lands in the default org');
    pass('API key: single org resolves, multi-org and no-org fail closed, no default-org fallback');

    // 6. Superadmin: DB decides. JWT claim alone and API keys never bypass payment.
    paid.delete(U.fakeSup);
    assert.equal((await exportPdf(bearer(U.fakeSup, orgC))).status, 402);
    r = await exportPdf(bearer(U.sup, orgC));
    assert.ok([202, 503].includes(r.status));
    assert.equal(jobs[jobs.length - 1].org_id, orgC);
    assert.equal((await exportPdf(key(U.sup))).status, 402);
    pass('superadmin bypass needs DB flag and a dashboard session');

    // 7. Status route: owner only, active member only, DB superadmin.
    const status = (id: string, h: Record<string, string>) => app.request(`/api/v1/astrology/reports/${id}`, { headers: h });
    assert.equal((await status(jobB.id, bearer(U.payer, orgB))).status, 200);
    assert.equal((await status(jobB.id, bearer(U.peer, orgB))).status, 403);
    assert.equal((await status(jobB.id, bearer(U.aAdmin, orgA))).status, 403);
    assert.equal((await status(jobB.id, bearer(U.fakeSup, orgC))).status, 403);
    assert.equal((await status(jobB.id, bearer(U.sup, orgC))).status, 200);
    members.find((m) => m.org === orgB && m.user === U.payer)!.active = false;
    assert.equal((await status(jobB.id, key(U.payer))).status, 403);
    members.find((m) => m.org === orgB && m.user === U.payer)!.active = true;
    pass('status: owner 200; peer, other org, claim-only superadmin, revoked owner 403; DB superadmin 200');

    // 8. Callback binds the media row to the exact active owner in the job org.
    const CLAIM = 'c'.repeat(64);
    const tx = (job: any) => async (work: any) => work(async (sql: string, p: any[]) => {
      if (sql.includes('FROM system_jobs')) return { rows: [{ ...job, claim_token: CLAIM, attempt: 1 }] };
      if (sql.includes('FROM organization_members')) {
        const m = find(p[0], p[1]);
        return { rows: m ? [{ user_id: m.user }] : [] };
      }
      if (sql.includes('INSERT INTO media_files')) {
        const row = { id: ids(), org_id: p[0], uploaded_by: p[1], is_public: false, storage_key: p[5], mime_type: 'application/pdf', file_name: 'r.pdf' };
        media.push(row);
        return { rows: [row] };
      }
      if (sql.includes('UPDATE system_jobs')) return { rows: [{ status: p[0], output_file_id: p[2], error_message: p[3] }] };
      return { rows: [] };
    });
    const done = (job: any) => finalizeWorkerCallback(tx(job) as any, {
      jobId: job.id, status: 'COMPLETED', outputFileId: null, errorMessage: null, claimToken: CLAIM, attempt: 1,
      result: {
        file_name: `horoscope_${job.id}_a1.pdf`, file_size: 9, sha256: 'b'.repeat(64),
        storage_key: `private/astrology_reports/horoscope_${job.id}_a1.pdf`,
      },
    });
    let out: any = await done(jobB);
    assert.equal(out.status, 'COMPLETED');
    const file = media[media.length - 1];
    assert.equal(file.org_id, orgB);
    assert.equal(file.uploaded_by, U.payer);
    const n = media.length;
    members.find((m) => m.org === orgB && m.user === U.payer)!.active = false;
    out = await done({ ...jobB, id: ids() });
    assert.equal(out.status, 'FAILED');
    assert.equal(out.error_message, 'OWNER_NOT_RESOLVABLE');
    out = await done({ ...jobB, id: ids(), payload: { ownerUserId: U.aAdmin } }); // owner of another org
    assert.equal(out.status, 'FAILED');
    out = await done({ ...jobB, id: ids(), payload: {} });
    assert.equal(out.status, 'FAILED');
    assert.equal(media.length, n, 'no media row registered for an unresolvable owner');
    members.find((m) => m.org === orgB && m.user === U.payer)!.active = true;
    pass('callback: exact active owner or FAILED, never the first member of the org');

    // 9. Download of the registered private file (storage policy, DB membership).
    const get = (h: Record<string, string>) => app.request(`/vault/files/${file.id}`, { headers: h });
    assert.equal((await get(bearer(U.payer, orgB))).status, 200);
    assert.equal((await get(bearer(U.payer, orgA))).status, 200, 'multi-org payer: token org is irrelevant, DB membership decides');
    assert.equal((await get(bearer(U.peer, orgB))).status, 403);
    assert.equal((await get(bearer(U.aAdmin, orgA))).status, 403);
    assert.equal((await get(bearer(U.dAdmin, DEFAULT_ORG))).status, 403, 'default-org admin is not an admin of org B');
    members.find((m) => m.org === orgB && m.user === U.peer)!.role = 'ADMIN';
    assert.equal((await get(bearer(U.peer, orgB))).status, 200, 'active org-B ADMIN per documented policy');
    members.find((m) => m.org === orgB && m.user === U.peer)!.role = 'MEMBER';
    members.find((m) => m.org === orgB && m.user === U.payer)!.active = false;
    assert.equal((await get(bearer(U.payer, orgB))).status, 403, 'revoked owner loses access');
    members.find((m) => m.org === orgB && m.user === U.payer)!.active = true;
    pass('download: owner 200; peer, other-org admin, default-org admin, revoked owner 403');

    // 10. The generic jobs API can no longer create paid report jobs.
    for (const t of ['ASTROLOGY_DEEP_REPORT', 'ASTROLOGY_REPORT']) {
      assert.equal((await validateJobDispatch(t, { userId: U.payer, role: 'MEMBER' }))?.status, 400);
    }
    pass('generic /jobs/dispatch rejects ASTROLOGY_* job types');
  } finally {
    globalThis.fetch = origFetch;
    (db as any).query = origQuery;
  }
}
main().catch((e) => { console.error(e); process.exit(1); });

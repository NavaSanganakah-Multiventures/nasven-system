/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Regression: superadmin product pricing (GET/PATCH /api/v1/payments/admin/products).
 *
 * The REAL mounted paymentsRouter, authMiddleware, superAdminOnlyMiddleware,
 * IP guard and fresh-session check run. Only the database is an in-memory
 * model (its SQL dispatch is by statement text, so it also pins that checkout
 * and the public catalogue read ACTIVE rows only, and that order rows keep the
 * price they were created with). Razorpay's HTTP API is stubbed.
 *
 * Run: NODE_ENV=test npx tsx backend/tests/test-admin-product-pricing.ts
 */
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';

type Product = { product_code: string; name: string; product_kind: string; amount_paise: string; currency: string; status: string; notes: Record<string, unknown>; updated_at: string };

const ALLOWED_IP = '203.0.113.7';
const OTHER_IP = '198.51.100.9';

async function main() {
  process.env.RAZORPAY_KEY_ID = 'fixture-id';
  process.env.RAZORPAY_KEY_SECRET = 'fixture-value';
  const { Hono } = await import('hono');
  const { db } = await import('../services/core-api/src/core/db/pool.ts');
  const { env } = await import('../services/core-api/src/core/config/env.ts');
  const { CryptoEngine } = await import('../services/core-api/src/core/security/crypto.ts');
  const { paymentsRouter } = await import('../services/core-api/src/modules/payments/payments.routes.ts');
  const { observabilityMiddleware } = await import('../services/core-api/src/middlewares/observability.middleware.ts');
  const { requireDeepReportAccess } = await import('../services/core-api/src/modules/payments/entitlement.service.ts');
  (env as any).ADMIN_ALLOWED_IPS = [ALLOWED_IP];

  let tick = 0;
  const stamp = () => `2030-01-01T00:00:00.${String(++tick).padStart(6, '0')}Z`;
  const products = new Map<string, Product>();
  const put = (p: Partial<Product> & { product_code: string }) =>
    products.set(p.product_code, { name: p.product_code, product_kind: 'astrology_report', amount_paise: '49900', currency: 'INR', status: 'ACTIVE', notes: {}, updated_at: stamp(), ...p });
  put({ product_code: 'astro_deep_report', name: 'Deep Report', notes: { report_units: 3, keep: 'x' } });
  put({ product_code: 'module_single', name: 'Module', product_kind: 'module', amount_paise: '99900' });

  const orders: Array<{ amount: number; units: number }> = [];
  const audits: any[] = [];
  const sessions = new Map<string, { fresh: boolean }>();
  const superDb = new Set<string>();
  const paidUsers = new Set<string>();
  let dbFailOnAudit = false;

  const clone = (p: Product) => ({ ...p, notes: JSON.parse(JSON.stringify(p.notes)) });
  const fake = async (sql: string, p: any[] = []) => {
    const q = sql.replace(/\s+/g, ' ');
    if (q.includes('last_reauthenticated_at FROM user_sessions')) {
      const s = sessions.get(p[0]);
      return { rows: s ? [{ last_reauthenticated_at: s.fresh ? new Date() : null }] : [] };
    }
    if (q.includes('FROM user_sessions')) {
      return { rows: sessions.has(p[0]) ? [{ last_active_at: new Date(), expires_at: new Date(Date.now() + 864e5), created_at: new Date() }] : [] };
    }
    if (q.includes('is_superadmin FROM users')) return { rows: [{ is_superadmin: superDb.has(p[0]) }] };
    if (q.includes('FROM payment_products ORDER BY')) return { rows: [...products.values()].map(clone) };
    if (q.includes('FROM payment_products WHERE product_code = $1 FOR UPDATE')) {
      const r = products.get(p[0]);
      return { rows: r ? [clone(r)] : [] };
    }
    if (q.startsWith('UPDATE payment_products')) {
      const r = products.get(p[0])!;
      Object.assign(r, { amount_paise: String(p[1]), status: p[2], notes: JSON.parse(p[3]), updated_at: stamp() });
      return { rows: [clone(r)] };
    }
    if (q.includes('INSERT INTO security_audit_logs')) {
      if (dbFailOnAudit) throw new Error('audit down');
      audits.push({ user_id: p[0], email: p[1], event_type: p[2], ip: p[3], metadata: JSON.parse(p[5]) });
      return { rows: [] };
    }
    if (q.includes("FROM payment_products WHERE status = 'ACTIVE' AND product_kind = $1")) {
      return { rows: [...products.values()].filter((r) => r.status === 'ACTIVE' && r.product_kind === p[0]).map((r) => ({ product_code: r.product_code, amount_paise: r.amount_paise })) };
    }
    if (q.includes("FROM payment_products WHERE product_code = $1 AND status = 'ACTIVE'")) {
      const r = products.get(p[0]);
      return { rows: r && r.status === 'ACTIVE' ? [clone(r)] : [] };
    }
    if (q.includes("FROM payment_products WHERE product_code = $1 AND status IN ('ACTIVE', 'ARCHIVED')")) {
      return { rows: products.has(p[0]) ? [{ x: 1 }] : [] };
    }
    if (q.startsWith('INSERT INTO razorpay_orders')) {
      orders.push({ amount: Number(p[3]), units: Number(p[7]) });
      return { rows: [{ id: randomUUID() }] };
    }
    if (q.includes('FROM razorpay_orders') || q.includes('FROM zoho_payment_sessions')) {
      return { rows: paidUsers.has(p[0]) ? [{ id: 'o' }] : [] };
    }
    return { rows: [] };
  };
  (db as any).query = fake;
  // Same model inside a transaction; a throw restores the pre-transaction state.
  (db as any).transaction = async (fn: (q: typeof fake) => Promise<unknown>) => {
    const snap = [...products.values()].map(clone);
    const auditLen = audits.length;
    try {
      return await fn(fake);
    } catch (err) {
      products.clear();
      snap.forEach((s) => products.set(s.product_code, s));
      audits.length = auditLen;
      throw err;
    }
  };
  globalThis.fetch = (async () => Response.json({ id: 'order_fixture' })) as typeof fetch;

  const app = new Hono<any>();
  app.use('*', observabilityMiddleware);
  app.route('/api/v1/payments', paymentsRouter);

  const sup = randomUUID(), fakeSup = randomUUID(), plain = randomUUID(), buyer = randomUUID();
  superDb.add(sup);
  const token = (userId: string, isSuperAdmin: boolean, fresh = true) => {
    const sessionId = randomUUID();
    sessions.set(sessionId, { fresh });
    return CryptoEngine.signAccessToken({ userId, email: `${userId}@example.test`, sessionId, role: 'MEMBER', isSuperAdmin });
  };
  const call = (method: string, path: string, opts: { tok?: string; body?: unknown; ip?: string } = {}) =>
    app.request(
      `/api/v1/payments${path}`,
      {
        method,
        headers: { 'Content-Type': 'application/json', ...(opts.tok ? { Authorization: `Bearer ${opts.tok}` } : {}) },
        body: opts.body === undefined ? undefined : typeof opts.body === 'string' ? opts.body : JSON.stringify(opts.body),
      },
      { incoming: { socket: { remoteAddress: opts.ip ?? ALLOWED_IP } } }
    );
  const patch = (code: string, body: unknown, tok = token(sup, true)) => call('PATCH', `/admin/products/${code}`, { tok, body });
  const list = async () => ((await (await call('GET', '/admin/products', { tok: token(sup, true) })).json()) as any).data.products as any[];

  let passed = 0;
  const test = async (name: string, fn: () => Promise<void>) => {
    await fn();
    passed++;
    console.log(`[PASS] ${name}`);
  };

  await test('no token -> 401; JWT superadmin claim without DB flag -> 403; DB flag without claim -> 403', async () => {
    assert.equal((await call('GET', '/admin/products')).status, 401);
    assert.equal((await call('PATCH', '/admin/products/astro_deep_report', { body: { amount_paise: 1000 } })).status, 401);
    assert.equal((await call('GET', '/admin/products', { tok: token(fakeSup, true) })).status, 403);
    assert.equal((await patch('astro_deep_report', { amount_paise: 1000 }, token(fakeSup, true))).status, 403);
    assert.equal((await patch('astro_deep_report', { amount_paise: 1000 }, token(plain, false))).status, 403);
    superDb.add(plain);
    assert.equal((await patch('astro_deep_report', { amount_paise: 1000 }, token(plain, false))).status, 403);
    superDb.delete(plain);
    assert.equal(products.get('astro_deep_report')!.amount_paise, '49900');
    assert.equal(audits.length, 0);
  });

  await test('superadmin from a non-allowlisted IP -> 403', async () => {
    const res = await call('PATCH', '/admin/products/astro_deep_report', { tok: token(sup, true), body: { amount_paise: 1000 }, ip: OTHER_IP });
    assert.equal(res.status, 403);
    assert.equal((await call('GET', '/admin/products', { tok: token(sup, true), ip: OTHER_IP })).status, 403);
    assert.equal(products.get('astro_deep_report')!.amount_paise, '49900');
  });

  await test('GET lists ACTIVE and ARCHIVED products with report_units (null for non-reports)', async () => {
    put({ product_code: 'old_report', status: 'ARCHIVED' });
    const rows = await list();
    const by = Object.fromEntries(rows.map((r) => [r.product_code, r]));
    assert.equal(by.astro_deep_report.report_units, 3);
    assert.equal(by.old_report.report_units, 2, 'default units');
    assert.equal(by.old_report.status, 'ARCHIVED');
    assert.equal(by.module_single.report_units, null);
    assert.equal(by.astro_deep_report.amount_paise, 49900);
    assert.match(by.astro_deep_report.updated_at, /^\d{4}-.*Z$/);
    assert.equal('notes' in by.astro_deep_report, false, 'notes are not exposed');
    products.delete('old_report');
  });

  await test('stale session -> 401 REAUTH_REQUIRED and nothing changes', async () => {
    const res = await patch('astro_deep_report', { amount_paise: 1000 }, token(sup, true, false));
    assert.equal(res.status, 401);
    assert.equal(((await res.json()) as any).error.code, 'REAUTH_REQUIRED');
    assert.equal(products.get('astro_deep_report')!.amount_paise, '49900');
  });

  await test('invalid input -> 400 and nothing changes', async () => {
    const cases: Array<[string, unknown]> = [
      ['astro_deep_report', { amount_paise: 99 }],
      ['astro_deep_report', { amount_paise: 0 }],
      ['astro_deep_report', { amount_paise: -500 }],
      ['astro_deep_report', { amount_paise: 100.5 }],
      ['astro_deep_report', { amount_paise: '500' }],
      ['astro_deep_report', { amount_paise: 1_000_000_001 }],
      ['astro_deep_report', { amount_paise: null }],
      ['astro_deep_report', { status: 'DELETED' }],
      ['astro_deep_report', { report_units: 0 }],
      ['astro_deep_report', { report_units: 21 }],
      ['astro_deep_report', { report_units: 2.5 }],
      ['astro_deep_report', { currency: 'USD' }],
      ['astro_deep_report', { product_kind: 'module' }],
      ['astro_deep_report', { product_code: 'x', amount_paise: 1000 }],
      ['astro_deep_report', { amount: 1000 }],
      ['astro_deep_report', {}],
      ['astro_deep_report', [1]],
      ['astro_deep_report', 'not json'],
      ['astro_deep_report', { amount_paise: 1000, expected_updated_at: 'yesterday' }],
      ['module_single', { report_units: 2 }],
      ["a'; DROP TABLE payment_products;--", { amount_paise: 1000 }],
    ];
    for (const [code, body] of cases) {
      const res = await patch(code.includes(' ') ? encodeURIComponent(code) : code, body);
      assert.equal(res.status, 400, `expected 400 for ${JSON.stringify(body)} on ${code}`);
    }
    assert.equal(products.get('astro_deep_report')!.amount_paise, '49900');
    assert.equal(products.get('module_single')!.notes.report_units, undefined);
    assert.equal(audits.length, 0);
  });

  await test('unknown product -> 404', async () => {
    assert.equal((await patch('nope', { amount_paise: 1000 })).status, 404);
  });

  await test('valid edit updates the row, keeps other notes, and writes one audit entry', async () => {
    const before = (await list()).find((r) => r.product_code === 'astro_deep_report');
    const res = await patch('astro_deep_report', { amount_paise: 75000, report_units: 5, expected_updated_at: before.updated_at });
    assert.equal(res.status, 200);
    const body = (await res.json()) as any;
    assert.equal(body.data.product.amount_paise, 75000);
    assert.equal(body.data.product.report_units, 5);
    assert.notEqual(body.data.product.updated_at, before.updated_at);
    const row = products.get('astro_deep_report')!;
    assert.equal(row.amount_paise, '75000');
    assert.deepEqual(row.notes, { report_units: 5, keep: 'x' });
    assert.equal(row.currency, 'INR');
    assert.equal(row.product_kind, 'astrology_report');
    assert.equal(audits.length, 1);
    const a = audits[0];
    assert.equal(a.user_id, sup);
    assert.equal(a.event_type, 'PAYMENT_PRODUCT_UPDATED');
    assert.equal(a.ip, ALLOWED_IP);
    assert.equal(a.metadata.product_code, 'astro_deep_report');
    assert.ok(a.metadata.request_id);
    assert.deepEqual(a.metadata.changes, { amount_paise: { from: 49900, to: 75000 }, report_units: { from: 3, to: 5 } });
    assert.doesNotMatch(JSON.stringify(a), /Bearer|password|token/i);
  });

  await test('stale expected_updated_at -> 409 and nothing changes; fresh value succeeds', async () => {
    const [current] = (await list()).filter((r) => r.product_code === 'astro_deep_report');
    const first = await patch('astro_deep_report', { amount_paise: 80000, expected_updated_at: current.updated_at });
    assert.equal(first.status, 200);
    const auditsBefore = audits.length;
    const second = await patch('astro_deep_report', { amount_paise: 90000, expected_updated_at: current.updated_at });
    assert.equal(second.status, 409);
    assert.equal(((await second.json()) as any).error.code, 'PRODUCT_CHANGED');
    assert.equal(products.get('astro_deep_report')!.amount_paise, '80000');
    assert.equal(audits.length, auditsBefore);
  });

  await test('expected_updated_at must have exactly six fractional digits (else 400, never a spurious 409)', async () => {
    const n = audits.length;
    for (const bad of ['2030-01-01T00:00:00Z', '2030-01-01T00:00:00.5Z', '2030-01-01T00:00:00.123Z', '2030-01-01T00:00:00.1234567Z']) {
      const res = await patch('astro_deep_report', { amount_paise: 81000, expected_updated_at: bad });
      assert.equal(res.status, 400, bad);
      assert.equal(((await res.json()) as any).error.code, 'VALIDATION_FAILED');
    }
    assert.equal(audits.length, n);
  });

  await test('a DB error in the fresh-session check returns a generic JSON 500 without internals', async () => {
    const good = token(sup, true);
    const real = (db as any).query;
    (db as any).query = async (sql: string, p: any[] = []) => {
      if (sql.includes('last_reauthenticated_at FROM user_sessions')) throw new Error('connection refused to 10.0.0.5:5432');
      return real(sql, p);
    };
    let res: Response;
    try { res = await patch('astro_deep_report', { amount_paise: 81000 }, good); } finally { (db as any).query = real; }
    assert.equal(res.status, 500);
    assert.match(res.headers.get('content-type') ?? '', /application\/json/);
    const text = await res.text();
    assert.equal(JSON.parse(text).success, false);
    assert.doesNotMatch(text, /10\.0\.0\.5|connection refused/);
    assert.equal(products.get('astro_deep_report')!.amount_paise, '80000');
  });

  await test('an edit that changes nothing writes no audit entry and keeps updated_at', async () => {
    const before = products.get('astro_deep_report')!.updated_at;
    const n = audits.length;
    const res = await patch('astro_deep_report', { amount_paise: 80000 });
    assert.equal(res.status, 200);
    assert.equal(((await res.json()) as any).data.changed, false);
    assert.equal(products.get('astro_deep_report')!.updated_at, before);
    assert.equal(audits.length, n);
  });

  await test('audit write failure rolls the edit back (no unaudited price change)', async () => {
    dbFailOnAudit = true;
    const res = await patch('astro_deep_report', { amount_paise: 12300 });
    dbFailOnAudit = false;
    assert.equal(res.status, 500);
    assert.equal(products.get('astro_deep_report')!.amount_paise, '80000');
  });

  await test('a new price applies to new orders only; existing orders keep their amount', async () => {
    products.get('astro_deep_report')!.status = 'ACTIVE';
    const create = () => call('POST', '/orders', { tok: token(buyer, false), body: { productCode: 'astro_deep_report' } });
    assert.equal((await create()).status, 201);
    assert.deepEqual(orders[0], { amount: 80000, units: 5 });
    assert.equal((await patch('astro_deep_report', { amount_paise: 15000, report_units: 2 })).status, 200);
    assert.equal((await create()).status, 201);
    assert.deepEqual(orders[1], { amount: 15000, units: 2 });
    assert.deepEqual(orders[0], { amount: 80000, units: 5 }, 'first order unchanged');
  });

  await test('ARCHIVED product leaves the public catalogue and rejects new orders', async () => {
    const visible = async () => (((await (await call('GET', '/products')).json()) as any).data.products as any[]).map((r) => r.product_code);
    assert.ok((await visible()).includes('astro_deep_report'));
    assert.equal((await patch('astro_deep_report', { status: 'ARCHIVED' })).status, 200);
    assert.equal((await visible()).includes('astro_deep_report'), false);
    const n = orders.length;
    const res = await call('POST', '/orders', { tok: token(buyer, false), body: { productCode: 'astro_deep_report' } });
    assert.equal(res.status, 400);
    assert.equal(orders.length, n, 'no order row created');
    assert.equal((await patch('astro_deep_report', { status: 'ACTIVE' })).status, 200);
    assert.ok((await visible()).includes('astro_deep_report'));
  });

  await test('buyers keep their purchased report access after the product is archived', async () => {
    paidUsers.add(buyer);
    assert.equal((await requireDeepReportAccess(buyer, false)).allowed, true);
    assert.equal((await patch('astro_deep_report', { status: 'ARCHIVED' })).status, 200);
    assert.equal((await requireDeepReportAccess(buyer, false)).allowed, true, 'archived product must not lock out payers');
    assert.equal((await requireDeepReportAccess(randomUUID(), false)).allowed, false, 'non-payer still denied');
    products.delete('astro_deep_report');
    const gone = await requireDeepReportAccess(buyer, false);
    assert.equal(gone.code, 'NOT_CONFIGURED', 'a missing product still fails closed');
  });

  console.log(`\n${passed} suites passed`);
  process.exit(0);
}

main().catch((err) => {
  console.error('[FAIL]', err);
  process.exit(1);
});

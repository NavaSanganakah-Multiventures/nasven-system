/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Regression: a paid PDF export whose heavy worker is unreachable ends in a
 * safe FAILED job with a clear retry message, without touching any payment,
 * order or entitlement table (no half entitlement, no double debit), and the
 * fail-closed gate answers 503 (not configured) or 402 (not paid) without
 * creating a job.
 *
 * Run: npx tsx backend/tests/test-deep-report-worker-down.ts
 */
import assert from 'node:assert/strict';

async function main() {
  const { Hono } = await import('hono');
  const { db } = await import('../services/core-api/src/core/db/pool.ts');
  const { AstrologyReportsController } = await import(
    '../services/core-api/src/modules/astrology/astrology.reports.controller.ts'
  );

  const USER = '11111111-1111-4111-8111-111111111111';
  let configured = true;
  let paid = true;
  let writes: string[] = [];
  const origQuery = db.query.bind(db);
  (db as any).query = async (sql: string, params: unknown[] = []) => {
    if (sql.includes('FROM payment_products')) return { rows: configured ? [{ x: 1 }] : [] };
    if (sql.includes('SELECT id, created_at FROM razorpay_orders')) return { rows: paid ? [{ id: 'o1', created_at: new Date() }] : [] };
    if (sql.includes('FROM razorpay_orders')) return { rows: paid ? [{ id: 'o1' }] : [] };
    if (sql.includes('FROM organization_members')) return { rows: [{ x: 1 }] };
    if (sql.includes('is_superadmin')) return { rows: [{ is_superadmin: false }] };
    if (/^\s*(INSERT|UPDATE|DELETE)/i.test(sql)) writes.push(sql.replace(/\s+/g, ' ').trim());
    if (sql.includes('UPDATE razorpay_orders') && sql.includes('+ 1')) return { rows: [{ id: 'o1' }] };
    if (sql.includes('UPDATE system_jobs SET entitlement_returned_at')) return { rows: [{ entitlement_source: 'razorpay', entitlement_order_id: 'o1' }] };
    if (sql.includes("UPDATE system_jobs") && sql.includes("'FAILED'")) return { rows: [{ id: 'job-1' }] };
    if (sql.includes('INSERT INTO system_jobs')) return { rows: [{ id: 'job-1' }] };
    return { rows: [] };
  };
  const origFetch = globalThis.fetch;
  globalThis.fetch = (async () => { throw new Error('connect ECONNREFUSED'); }) as typeof fetch;

  const app = new Hono<any>();
  // JWT claims isSuperAdmin=true but the DB says false: must not bypass.
  app.use('*', async (c, next) => { c.set('user', { userId: USER, orgId: 'org-1', isSuperAdmin: true }); await next(); });
  app.post('/deep', AstrologyReportsController.generateDeepReport);
  const post = () => app.request('/deep', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ year: 1990, month: 5, day: 15, hour: 10, minute: 30, exportPdf: true }),
  });

  try {
    const res = await post();
    const json: any = await res.json();
    assert.equal(res.status, 503);
    assert.equal(json.error.code, 'WORKER_UNAVAILABLE');
    assert.match(json.error.message, /retry/i);
    assert.equal(json.data.status, 'FAILED');
    assert.ok(writes.some((w) => w.startsWith('UPDATE system_jobs') && w.includes("'FAILED'")), 'job marked FAILED');
    // The only payment-table writes are the unit taken for the job and its return (net zero).
    const unitWrites = writes.filter((w) => !/system_jobs|calculation_history|api_usage/i.test(w));
    assert.equal(unitWrites.length, 2, `only unit take and return: ${writes.join(' | ')}`);
    assert.ok(unitWrites[0].includes('entitlement_units_used + 1') && unitWrites[1].includes('GREATEST(entitlement_units_used - 1, 0)'));
    assert.ok(writes.some((w) => w.startsWith('UPDATE system_jobs SET entitlement_returned_at')), 'unit returned for the FAILED job');
    console.log('[PASS] worker down: job FAILED, retry message, unit taken and returned');

    writes = [];
    paid = false;
    let r = await post();
    assert.equal(r.status, 402);
    await new Promise((r) => setTimeout(r, 25));
    assert.ok(!writes.some((w) => w.includes('system_jobs')), 'no job for unpaid user');
    assert.equal(writes.length, 0, `refused export must not log birth details: ${writes.join(' | ')}`);
    console.log('[PASS] unpaid user refused with 402 and no job (JWT-only superadmin claim ignored)');

    configured = false;
    r = await post();
    const body: any = await r.json();
    assert.equal(r.status, 503);
    assert.equal(body.error.code, 'PDF_EXPORT_UNAVAILABLE');
    await new Promise((r) => setTimeout(r, 25));
    assert.ok(!writes.some((w) => w.includes('system_jobs')), 'no job when product not configured');
    assert.equal(writes.length, 0, `unconfigured refusal must not log birth details: ${writes.join(' | ')}`);
    console.log('[PASS] unconfigured product fails closed with 503 and no job');
  } finally {
    globalThis.fetch = origFetch;
    (db as any).query = origQuery;
  }
}
main().catch((e) => { console.error(e); process.exit(1); });

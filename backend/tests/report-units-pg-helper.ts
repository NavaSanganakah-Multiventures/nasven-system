/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Shared setup for the real-PostgreSQL report unit tests (CI only). It uses the
 * MIGRATED database (npx tsx backend/scripts/ci/run-migrations.ts) through the real db
 * facade, so the schema is the one production gets. Every test creates its own users,
 * organization and payments (random ids), so nothing depends on or disturbs other rows.
 * Secrets are generated at runtime. Nothing here is a credential.
 */
import { randomBytes, randomUUID } from 'node:crypto';

/** SKIP locally, FAIL in CI when the database is missing. Returns true when the test should run. */
export function pgGate(name: string): boolean {
  if (process.env.DATABASE_URL) return true;
  if (process.env.CI) {
    console.error(`[FAIL] ${name}: DATABASE_URL is required in CI (postgres service container missing)`);
    process.exit(1);
  }
  console.log(`[SKIP] ${name}: DATABASE_URL is not set. It runs in CI against a migrated postgres service container.`);
  return false;
}

/** Must run before the core-api modules are imported: the env is read at import time. */
export function pgEnv(): { rzpSecret: string; zohoSecret: string } {
  const rzpSecret = randomBytes(24).toString('hex');
  const zohoSecret = randomBytes(24).toString('hex');
  Object.assign(process.env, {
    NODE_ENV: 'test',
    USE_REAL_DB: 'true',
    DATABASE_POOL_MAX: '40',
    // High quota so the job quota can never mask the unit result.
    JOB_QUOTA_USER_ACTIVE: '1000',
    JOB_QUOTA_ORG_ACTIVE: '1000',
    JOB_QUOTA_USER_PER_HOUR: '1000',
    JOB_QUOTA_ORG_PER_HOUR: '1000',
    RAZORPAY_WEBHOOK_SECRET: rzpSecret,
    ZOHO_PAYMENTS_WEBHOOK_SECRET: zohoSecret,
  });
  return { rzpSecret, zohoSecret };
}

export type Table = 'razorpay_orders' | 'zoho_payment_sessions';

export async function pgWorld() {
  const secrets = pgEnv();
  const { db } = await import('../services/core-api/src/core/db/pool.ts');
  const { hmacSha256Hex } = await import('../services/core-api/src/modules/payments/payment-crypto.ts');
  const { createReportJob } = await import('../services/core-api/src/modules/jobs/jobs.create.ts');
  const q = (sql: string, p?: unknown[]) => db.query(sql, p);

  await q(
    `INSERT INTO payment_products (product_code, name, amount_paise, status) VALUES ('astro_deep_report', 'Deep Report', 49900, 'ACTIVE')
     ON CONFLICT (product_code) DO UPDATE SET status = 'ACTIVE'`
  );
  const tag = randomBytes(5).toString('hex');

  async function newOrgWithUsers(count: number) {
    const org = (await q(`INSERT INTO organizations (name, slug) VALUES ($1, $2) RETURNING id`, [`RU ${tag}`, `ru-${randomUUID()}`])).rows[0].id as string;
    const users: string[] = [];
    for (let i = 0; i < count; i++) {
      const id = (await q(
        `INSERT INTO users (email, password_hash, full_name, is_verified) VALUES ($1, 'not-a-real-hash', 'RU Test', true) RETURNING id`,
        [`ru-${randomUUID()}@example.test`]
      )).rows[0].id as string;
      await q(`INSERT INTO organization_members (org_id, user_id, role) VALUES ($1, $2, 'MEMBER')`, [org, id]);
      users.push(id);
    }
    return { org, users };
  }

  /** A PAID deep report payment with 2 units. Returns its row id and the gateway ids the webhooks refer to. */
  async function addPayment(table: Table, org: string, user: string, status = 'PAID') {
    const gatewayId = `${table === 'razorpay_orders' ? 'order' : 'zs'}_${randomBytes(8).toString('hex')}`;
    const paymentId = `${table === 'razorpay_orders' ? 'pay' : 'zp'}_${randomBytes(8).toString('hex')}`;
    const amount = 49900;
    const id = table === 'razorpay_orders'
      ? (await q(
          `INSERT INTO razorpay_orders (org_id, user_id, product_kind, product_ref, amount_paise, receipt, razorpay_order_id, status)
           VALUES ($1, $2, 'astrology_report', 'astro_deep_report', $3, $4, $5, $6) RETURNING id`,
          [org, user, amount, `rc_${gatewayId}`, gatewayId, status]
        )).rows[0].id as string
      : (await q(
          `INSERT INTO zoho_payment_sessions (org_id, user_id, product_kind, product_ref, amount_paise, reference_number, zoho_session_id, zoho_payment_id, status)
           VALUES ($1, $2, 'astrology_report', 'astro_deep_report', $3, $4, $5, $6, $7) RETURNING id`,
          [org, user, amount, `rf_${gatewayId}`, gatewayId, paymentId, status]
        )).rows[0].id as string;
    return { id, table, gatewayId, paymentId, amount };
  }

  const row = async (table: Table, id: string) =>
    (await q(`SELECT status, refunded_at, entitlement_units_used AS used, entitlement_units_total AS total FROM ${table} WHERE id = $1`, [id])).rows[0];
  const jobsOf = async (org: string, user: string) =>
    (await q(`SELECT id, status, entitlement_source, entitlement_order_id, entitlement_returned_at FROM system_jobs
               WHERE org_id = $1 AND payload->>'ownerUserId' = $2`, [org, user])).rows;

  /** The real public creation path; only the worker dispatch is stubbed. */
  const create = (org: string, user: string) =>
    createReportJob(
      { jobType: 'ASTROLOGY_DEEP_REPORT', payload: {}, userId: user, claimedOrgId: org, superAdmin: false },
      { transaction: (work: any) => db.transaction(work), dispatch: async () => true } as never
    );

  // Signed deliveries (same HMAC helpers the handlers use).
  const rzpRaw = (event: string, payload: Record<string, unknown>) => JSON.stringify({ event, payload });
  const rzpSign = (raw: string) => hmacSha256Hex(secrets.rzpSecret, raw);
  const zohoRaw = (type: string, data: Record<string, unknown>, eventId = randomUUID()) =>
    JSON.stringify({ event_id: eventId, event_type: type, event_data: data });
  const zohoSign = async (raw: string) => {
    const ts = String(Math.floor(Date.now() / 1000));
    return `t=${ts},v=${await hmacSha256Hex(secrets.zohoSecret, `${ts}.${raw}`)}`;
  };

  return { db, q, tag, newOrgWithUsers, addPayment, row, jobsOf, create, rzpRaw, rzpSign, zohoRaw, zohoSign };
}

export type PgWorld = Awaited<ReturnType<typeof pgWorld>>;

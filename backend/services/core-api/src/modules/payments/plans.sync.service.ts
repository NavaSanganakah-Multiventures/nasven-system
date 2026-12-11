/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Razorpay plan synchronisation — both directions.
 *
 * pull: plans created in the Razorpay dashboard are imported into
 *       `razorpay_plans` (source = 'dashboard').
 * push: plans that exist only in the database get a Razorpay plan id written
 *       back into the same row (source = 'code').
 *
 * Nothing here knows a price or a plan id in advance — the table is the truth.
 */

import { db } from '../../core/db/pool';
import { razorpay, razorpayConfigured, type RazorpayAccount, type RazorpayPlanEntity } from './razorpay.client';
import { productKindFilter, productKindForAccount } from './plan-account-scope';

const PERIODS = ['daily', 'weekly', 'monthly', 'quarterly', 'yearly'] as const;
type Period = (typeof PERIODS)[number];
const MIN_DAILY_INTERVAL = 7;
const LOCK_KEY = 815001; // pg advisory lock: one sync at a time across instances

export interface SyncResult {
  pushed: number;
  pulled: number;
  updated: number;
  skipped: number;
  errors: string[];
}

interface PlanRow {
  plan_code: string;
  razorpay_plan_id: string | null;
  name: string;
  description: string | null;
  amount_paise: string | number;
  currency: string;
  period: string;
  interval_count: string | number;
}

function slugify(value: string): string {
  const slug = value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return slug.slice(0, 40) || 'plan';
}

function asPeriod(value: unknown): Period | null {
  return PERIODS.includes(value as Period) ? (value as Period) : null;
}

function asPositiveInt(value: unknown): number | null {
  const num = Number(value);
  return Number.isFinite(num) && Number.isInteger(num) && num > 0 ? num : null;
}

/** Creates the Razorpay plan for every row that does not have an id yet. */
export async function pushUnsyncedPlans(result: SyncResult, account: RazorpayAccount = 'platform'): Promise<void> {
  const scope = productKindFilter(account);
  const pending = await db.query(
    `SELECT plan_code, razorpay_plan_id, name, description, amount_paise, currency,
            period, interval_count
       FROM razorpay_plans
      WHERE razorpay_plan_id IS NULL AND status = 'ACTIVE' AND ${scope.sql}
      ORDER BY created_at ASC`,
    scope.params
  );

  for (const row of pending.rows as PlanRow[]) {
    const amountPaise = asPositiveInt(row.amount_paise);
    const interval = asPositiveInt(row.interval_count);
    const period = asPeriod(row.period);

    if (amountPaise === null || amountPaise < 100 || interval === null || period === null) {
      result.errors.push(`${row.plan_code}: invalid amount, interval or period`);
      continue;
    }
    if (period === 'daily' && interval < MIN_DAILY_INTERVAL) {
      result.errors.push(`${row.plan_code}: Razorpay requires a daily interval of at least ${MIN_DAILY_INTERVAL}`);
      continue;
    }

    try {
      const created = await razorpay.createPlan({
        name: row.name,
        description: row.description ?? undefined,
        amountPaise,
        currency: row.currency,
        period,
        interval,
        notes: { plan_code: row.plan_code },
      }, account);

      await db.query(
        `UPDATE razorpay_plans
            SET razorpay_plan_id = $2, source = 'code', synced_at = CURRENT_TIMESTAMP,
                updated_at = CURRENT_TIMESTAMP
          WHERE plan_code = $1`,
        [row.plan_code, created.id]
      );
      result.pushed += 1;
    } catch (error) {
      result.errors.push(`${row.plan_code}: ${(error as Error).message}`);
    }
  }
}

/** Imports plans that exist only in Razorpay, and refreshes dashboard-owned rows. */
export async function pullPlans(result: SyncResult, account: RazorpayAccount = 'platform'): Promise<void> {
  // The account MUST follow through: without it every pull reads the platform
  // account and its plans leak into the astrology catalogue (and vice versa).
  const remote = await razorpay.listPlans(20, account);

  for (const plan of remote) {
    const item = plan.item ?? {};
    const amount = asPositiveInt(item.amount);
    const name = item.name ?? plan.id;

    if (amount === null || amount < 100) {
      result.skipped += 1;
      continue;
    }

    const period = asPeriod(plan.period) ?? 'monthly';
    const interval = asPositiveInt(plan.interval) ?? 1;

    // A plan we pushed earlier comes back here too; match it by our own note.
    const noted = plan.notes?.plan_code;
    const existing = await db.query(
      `SELECT plan_code, source FROM razorpay_plans
        WHERE razorpay_plan_id = $1 OR plan_code = $2
        LIMIT 1`,
      [plan.id, noted ?? '']
    );

    const row = existing.rows[0];
    if (row) {
      if (row.source === 'dashboard') {
        await db.query(
          `UPDATE razorpay_plans
              SET name = $2, description = $3, amount_paise = $4, currency = $5,
                  period = $6, interval_count = $7, synced_at = CURRENT_TIMESTAMP,
                  updated_at = CURRENT_TIMESTAMP
            WHERE plan_code = $1`,
          [row.plan_code, name, item.description ?? null, amount, item.currency ?? 'INR', period, interval]
        );
        result.updated += 1;
      } else {
        result.skipped += 1;
      }
      continue;
    }

    // The full plan id keeps two same-named dashboard plans apart.
    const planCode = `${slugify(name).slice(0, 45)}-${plan.id.toLowerCase()}`;

    try {
      await db.query(
        `INSERT INTO razorpay_plans
           (plan_code, razorpay_plan_id, name, description, amount_paise, currency,
            period, interval_count, product_kind, source, synced_at)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, 'dashboard', CURRENT_TIMESTAMP)
         ON CONFLICT (razorpay_plan_id) DO NOTHING`,
        [
          planCode,
          plan.id,
          name,
          item.description ?? null,
          amount,
          item.currency ?? 'INR',
          period,
          interval,
          productKindForAccount(account),
        ]
      );
      result.pulled += 1;
    } catch (error) {
      result.errors.push(`${plan.id}: ${(error as Error).message}`);
    }
  }
}

/**
 * Runs both directions and reports what happened. A Postgres advisory lock
 * stops two overlapping sync requests from creating the same plan twice.
 */
export async function syncPlans(account: RazorpayAccount = 'platform'): Promise<SyncResult> {
  const result: SyncResult = { pushed: 0, pulled: 0, updated: 0, skipped: 0, errors: [] };

  if (!razorpayConfigured(account)) {
    result.errors.push('Razorpay keys are not configured');
    return result;
  }

  const lock = await db.query('SELECT pg_try_advisory_lock($1) AS locked', [LOCK_KEY]);
  if (!lock.rows[0]?.locked) {
    result.errors.push('Another plan sync is already running');
    return result;
  }

  try {
    await pushUnsyncedPlans(result, account);
    await pullPlans(result, account);
  } finally {
    await db.query('SELECT pg_advisory_unlock($1)', [LOCK_KEY]);
  }

  return result;
}

/** Plans shown on a public pricing page — database only, never Razorpay. */
export async function listActivePlans(productKind: string) {
  const res = await db.query(
    `SELECT plan_code, name, description, amount_paise, currency, period, interval_count,
            product_kind, razorpay_plan_id IS NOT NULL AS purchasable
       FROM razorpay_plans
      WHERE status = 'ACTIVE' AND product_kind = $1
      ORDER BY amount_paise ASC`,
    [productKind]
  );

  return res.rows.map((row: Record<string, unknown>) => ({
    planCode: row.plan_code,
    name: row.name,
    description: row.description,
    amountPaise: Number(row.amount_paise),
    currency: row.currency,
    period: row.period,
    intervalCount: Number(row.interval_count),
    productKind: row.product_kind,
    purchasable: row.purchasable,
  }));
}

export type { RazorpayPlanEntity };

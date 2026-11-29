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
import { razorpay, razorpayConfigured, type RazorpayPlanEntity } from './razorpay.client';

export interface SyncResult {
  pushed: number;
  pulled: number;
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
  period: 'daily' | 'weekly' | 'monthly' | 'quarterly' | 'yearly';
  interval_count: number;
}

function slugify(value: string): string {
  const slug = value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return slug || 'plan';
}

/** Creates the Razorpay plan for every row that does not have an id yet. */
export async function pushUnsyncedPlans(result: SyncResult): Promise<void> {
  const pending = await db.query(
    `SELECT plan_code, razorpay_plan_id, name, description, amount_paise, currency,
            period, interval_count
       FROM razorpay_plans
      WHERE razorpay_plan_id IS NULL AND status = 'ACTIVE'
      ORDER BY created_at ASC`
  );

  for (const row of pending.rows as PlanRow[]) {
    try {
      const created = await razorpay.createPlan({
        name: row.name,
        description: row.description ?? undefined,
        amountPaise: Number(row.amount_paise),
        currency: row.currency,
        period: row.period,
        interval: Number(row.interval_count),
        notes: { plan_code: row.plan_code },
      });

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

/** Imports plans that exist only in Razorpay into the local table. */
export async function pullPlans(result: SyncResult): Promise<void> {
  const remote = await razorpay.listPlans();

  for (const plan of remote) {
    const item = plan.item ?? {};
    const amount = Number(item.amount ?? 0);
    const name = item.name ?? plan.id;

    if (amount < 100) {
      result.skipped += 1;
      continue;
    }

    const existing = await db.query(
      'SELECT plan_code FROM razorpay_plans WHERE razorpay_plan_id = $1',
      [plan.id]
    );
    if (existing.rows.length > 0) {
      result.skipped += 1;
      continue;
    }

    const baseCode = slugify(name);
    const planCode = `${baseCode}-${plan.id.slice(-6)}`;

    try {
      await db.query(
        `INSERT INTO razorpay_plans
           (plan_code, razorpay_plan_id, name, description, amount_paise, currency,
            period, interval_count, product_kind, source, synced_at)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, 'astrology_plan', 'dashboard', CURRENT_TIMESTAMP)
         ON CONFLICT (razorpay_plan_id) DO NOTHING`,
        [
          planCode,
          plan.id,
          name,
          item.description ?? null,
          amount,
          item.currency ?? 'INR',
          (plan.period ?? 'monthly') as PlanRow['period'],
          Number(plan.interval ?? 1),
        ]
      );
      result.pulled += 1;
    } catch (error) {
      result.errors.push(`${plan.id}: ${(error as Error).message}`);
    }
  }
}

/** Runs both directions and reports what happened. */
export async function syncPlans(): Promise<SyncResult> {
  const result: SyncResult = { pushed: 0, pulled: 0, skipped: 0, errors: [] };

  if (!razorpayConfigured()) {
    result.errors.push('Razorpay keys are not configured');
    return result;
  }

  await pushUnsyncedPlans(result);
  await pullPlans(result);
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

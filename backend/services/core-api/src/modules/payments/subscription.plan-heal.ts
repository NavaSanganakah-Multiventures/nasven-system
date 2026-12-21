/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Self-heal for a subscription whose stored `razorpay_plan_id` is not usable
 * on the target account — typically a plan pushed before the two-account
 * split, or a plan deleted on the Razorpay dashboard. Split from
 * subscription.service.ts (Rule 12).
 *
 * The table is the source of truth for price and cadence: the plan is
 * re-created on the account straight from its database row and the new id is
 * written back, so checkout recovers without an operator resync.
 */

import { db } from '../../core/db/pool';
import { razorpay, RazorpayError, type RazorpayAccount } from './razorpay.client';

const VALID_PERIODS = new Set(['daily', 'weekly', 'monthly', 'quarterly', 'yearly']);

/** The `razorpay_plans` columns the heal needs (subset of a query row). */
export interface PlanRow {
  plan_code: string;
  name: string;
  description: string | null;
  amount_paise: string | number;
  currency: string;
  period: string;
  interval_count: string | number;
}

/**
 * True when Razorpay refused the subscription because the plan id itself is
 * not usable on this account. Razorpay phrases this two ways:
 *   - 400 "...plan id..." (validation wording)
 *   - 400 "The ID provided is invalid or could not be found." (live wording,
 *     observed in production after the two-account split)
 * `plan_id` is the only id this call sends, so the generic ID message is a
 * plan failure here too. Anything else — auth (401), amount/period
 * validation, outage — must reach the caller untouched.
 */
export function isPlanMissingOnAccount(error: unknown): boolean {
  if (!(error instanceof RazorpayError) || error.status !== 400 || error.description === null) {
    return false;
  }
  return /\bplan\b/i.test(error.description) || /id provided is invalid/i.test(error.description);
}

/**
 * Creates the plan on the target account straight from the database row and
 * writes the new id back into the same row. The astrology catalogue is only
 * ever used by the astrology account, so overwriting a stale id cannot break
 * the other one.
 */
export async function repushPlanToAccount(
  row: PlanRow,
  account: RazorpayAccount = 'platform'
): Promise<string> {
  const amountPaise = Number(row.amount_paise);
  const interval = Number(row.interval_count);
  const period = String(row.period);

  if (!Number.isInteger(amountPaise) || amountPaise < 100) {
    throw new Error(`Plan ${row.plan_code} has an invalid amount and cannot be re-pushed`);
  }
  if (!Number.isInteger(interval) || interval < 1 || !VALID_PERIODS.has(period)) {
    throw new Error(`Plan ${row.plan_code} has an invalid period or interval and cannot be re-pushed`);
  }

  const created = await razorpay.createPlan(
    {
      name: String(row.name),
      description: row.description ?? undefined,
      amountPaise,
      currency: String(row.currency || 'INR'),
      period: period as 'daily' | 'weekly' | 'monthly' | 'quarterly' | 'yearly',
      interval,
      notes: { plan_code: String(row.plan_code) },
    },
    account
  );

  await db.query(
    `UPDATE razorpay_plans
        SET razorpay_plan_id = $2, source = 'code', synced_at = CURRENT_TIMESTAMP,
            updated_at = CURRENT_TIMESTAMP
      WHERE plan_code = $1`,
    [row.plan_code, created.id]
  );

  return created.id;
}

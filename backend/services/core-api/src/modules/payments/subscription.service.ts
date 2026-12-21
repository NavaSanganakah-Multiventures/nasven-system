/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Recurring subscriptions: create a Razorpay subscription for a plan that
 * already exists in `razorpay_plans`, and keep the local row in step with the
 * subscription.* webhook events.
 */

import { db } from '../../core/db/pool';
import {
  razorpay,
  razorpayConfigured,
  razorpayKeyId,
  RazorpayError,
  type RazorpayAccount,
} from './razorpay.client';
import { grantPlanToUser, hasOtherActiveSubscription, revokePlanForUser } from './entitlement.service';
import { logger, sanitizeLogError } from '../../core/observability/logger';

const VALID_PERIODS = new Set(['daily', 'weekly', 'monthly', 'quarterly', 'yearly']);

export interface CreateSubscriptionInput {
  userId?: string;
  orgId?: string;
  planCode: string;
  /** How many billing cycles to charge; the caller decides (e.g. 12 for a year of monthly). */
  totalCount: number;
  account?: RazorpayAccount;
}

export interface CreatedSubscription {
  planCode: string;
  razorpaySubscriptionId: string;
  shortUrl: string | null;
  keyId: string;
  amountPaise: number;
  currency: string;
  planName: string;
  description: string | null;
}

const STATUS_MAP: Record<string, string> = {
  'subscription.authenticated': 'AUTHENTICATED',
  'subscription.activated': 'ACTIVE',
  'subscription.charged': 'ACTIVE',
  'subscription.pending': 'PENDING',
  'subscription.halted': 'HALTED',
  'subscription.cancelled': 'CANCELLED',
  'subscription.completed': 'COMPLETED',
  'subscription.paused': 'PAUSED',
  'subscription.resumed': 'ACTIVE',
  'subscription.updated': 'ACTIVE',
};

export async function createSubscription(
  input: CreateSubscriptionInput
): Promise<CreatedSubscription> {
  if (!razorpayConfigured(input.account)) {
    throw new Error('Razorpay is not configured');
  }
  if (!Number.isInteger(input.totalCount) || input.totalCount < 1) {
    throw new Error('totalCount must be a positive integer');
  }

  const plan = await db.query(
    `SELECT plan_code, razorpay_plan_id, name, description, amount_paise, currency, status,
            period, interval_count
       FROM razorpay_plans
      WHERE plan_code = $1 AND status = 'ACTIVE'
      LIMIT 1`,
    [input.planCode]
  );
  const row = plan.rows[0];
  if (!row) {
    throw new Error(`Unknown plan: ${input.planCode}`);
  }
  if (!row.razorpay_plan_id) {
    throw new Error(`Plan ${input.planCode} is not synced to Razorpay yet`);
  }

  const subscriptionInput = {
    planId: String(row.razorpay_plan_id),
    totalCount: input.totalCount,
    notes: {
      plan_code: input.planCode,
      org_id: input.orgId ?? '',
      user_id: input.userId ?? '',
    },
  };

  let remote: Awaited<ReturnType<typeof razorpay.createSubscription>>;
  try {
    remote = await razorpay.createSubscription(subscriptionInput, input.account);
  } catch (error) {
    if (!isPlanMissingOnAccount(error)) throw error;
    // The stored plan id is not valid on THIS Razorpay account — typically a
    // plan pushed before the two-account split, or a plan deleted on the
    // dashboard. Re-push the plan from the database row to this account and
    // retry once instead of failing every checkout until an operator resyncs.
    const healedPlanId = await repushPlanToAccount(row, input.account);
    logger.warn('payments.subscription_plan_repushed', {
      planCode: input.planCode,
      account: input.account ?? 'platform',
      previousPlanId: subscriptionInput.planId,
      reason: (error as Error).message,
    });
    remote = await razorpay.createSubscription(
      { ...subscriptionInput, planId: healedPlanId },
      input.account
    );
  }

  await db.query(
    `INSERT INTO razorpay_subscriptions
       (org_id, user_id, plan_code, razorpay_plan_id, razorpay_subscription_id,
        status, total_count, short_url)
     VALUES ($1, $2, $3, $4, $5, 'CREATED', $6, $7)
     ON CONFLICT (razorpay_subscription_id) DO NOTHING`,
    [
      input.orgId ?? null,
      input.userId ?? null,
      input.planCode,
      String(row.razorpay_plan_id),
      remote.id,
      input.totalCount,
      remote.short_url ?? null,
    ]
  );

  return {
    planCode: input.planCode,
    razorpaySubscriptionId: remote.id,
    shortUrl: remote.short_url ?? null,
    keyId: razorpayKeyId(input.account),
    amountPaise: Number(row.amount_paise),
    currency: String(row.currency || 'INR'),
    planName: String(row.name),
    description: row.description ? String(row.description) : null,
  };
}

/**
 * True when Razorpay refused the subscription because the plan id itself is
 * not usable on this account (400 whose reason mentions the plan). Anything
 * else — auth, validation, outage — must reach the caller untouched.
 */
function isPlanMissingOnAccount(error: unknown): boolean {
  return (
    error instanceof RazorpayError &&
    error.status === 400 &&
    error.description !== null &&
    /\bplan\b/i.test(error.description)
  );
}

/**
 * Creates the plan on the target account straight from the database row (the
 * table is the source of truth for price and cadence) and writes the new id
 * back into the same row. The astrology catalogue is only ever used by the
 * astrology account, so overwriting the stale id cannot break the other one.
 */
async function repushPlanToAccount(
  row: {
    plan_code: string;
    name: string;
    description: string | null;
    amount_paise: string | number;
    currency: string;
    period: string;
    interval_count: string | number;
  },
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

function toTimestamp(value: unknown): string | null {
  const seconds = Number(value);
  if (!Number.isFinite(seconds) || seconds <= 0) return null;
  return new Date(seconds * 1000).toISOString();
}

/** Applies one subscription.* webhook event to the local row. */
export async function applySubscriptionEvent(
  event: string,
  entity: Record<string, unknown>
): Promise<void> {
  const subscriptionId = entity.id ? String(entity.id) : '';
  if (!subscriptionId) return;

  const status = STATUS_MAP[event] ?? String(entity.status ?? 'UNKNOWN').toUpperCase();

  await db.query(
    `UPDATE razorpay_subscriptions
        SET status = $2,
            paid_count = COALESCE($3, paid_count),
            current_start = COALESCE($4, current_start),
            current_end = COALESCE($5, current_end),
            updated_at = CURRENT_TIMESTAMP
      WHERE razorpay_subscription_id = $1`,
    [
      subscriptionId,
      status,
      Number.isFinite(Number(entity.paid_count)) ? Number(entity.paid_count) : null,
      toTimestamp(entity.current_start),
      toTimestamp(entity.current_end),
    ]
  );

  // A paying subscriber is moved onto the plan they bought; an ended
  // subscription loses it again. Failure here must not lose the webhook: the
  // row is already updated, so we only log.
  const local = await getSubscription(subscriptionId);
  const userId = local?.user_id ? String(local.user_id) : '';
  const planCode = local?.plan_code ? String(local.plan_code) : '';

  if (userId) {
    if (status === 'ACTIVE' && planCode) {
      await grantPlanToUser(userId, planCode).catch((error: unknown) => {
        logger.error('payments.entitlement_grant_failed', { error: sanitizeLogError(error) });
      });
    } else if (status === 'CANCELLED' || status === 'COMPLETED' || status === 'HALTED') {
      // One ended subscription must not downgrade a user who still pays for
      // another plan. Only revoke when no other subscription is ACTIVE.
      const stillActive = await hasOtherActiveSubscription(userId, subscriptionId).catch(
        (error: unknown) => {
          logger.error('payments.entitlement_check_failed', { error: sanitizeLogError(error) });
          return true; // fail safe: keep the paid plan rather than over-revoke
        }
      );
      if (!stillActive) {
        await revokePlanForUser(userId, planCode).catch((error: unknown) => {
          logger.error('payments.entitlement_revoke_failed', { error: sanitizeLogError(error) });
        });
      }
    }
  }
}

/** Local view of one subscription, used by the entitlement layer. */
export async function getSubscription(subscriptionId: string) {
  const res = await db.query(
    `SELECT id, org_id, user_id, plan_code, status, current_start, current_end, paid_count, gateway
       FROM razorpay_subscriptions
      WHERE razorpay_subscription_id = $1
      LIMIT 1`,
    [subscriptionId]
  );
  return res.rows[0] ?? null;
}

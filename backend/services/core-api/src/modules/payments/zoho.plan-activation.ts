/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Zoho plan activation: subscription row plus plan grant for a PAID astrology_plan session.
 * Split out of zoho.service.ts (Rule 12: file size limit). Callers must have already
 * marked the session PAID, and never call this for a REFUNDED session.
 */
import { db } from '../../core/db/pool';
import { grantPlanToUser } from './entitlement.service';

const PERIOD_DAYS: Record<string, number> = { daily: 1, weekly: 7, monthly: 30, quarterly: 90, yearly: 365 };

export async function activateZohoPlan(row: Record<string, any>, paymentId: string): Promise<boolean> {
  if (row.product_kind !== 'astrology_plan' || !row.plan_code || !row.user_id) return false;
  const days = PERIOD_DAYS[String(row.period || 'monthly')] ?? 30;
  const now = new Date();
  const end = new Date(now.getTime() + days * 24 * 60 * 60 * 1000);
  const externalId = `zoho_${String(row.zoho_session_id || row.id)}`.slice(0, 60);

  await db.query(
    `INSERT INTO razorpay_subscriptions
       (org_id, user_id, plan_code, razorpay_subscription_id, status, total_count, paid_count,
        current_start, current_end, gateway, last_payment_id)
     VALUES ($1, $2, $3, $4, 'ACTIVE', 1, 1, $5, $6, 'ZOHO', $7)
     ON CONFLICT (razorpay_subscription_id) DO UPDATE SET
       status = 'ACTIVE',
       paid_count = GREATEST(razorpay_subscriptions.paid_count, 1),
       last_payment_id = EXCLUDED.last_payment_id,
       current_start = COALESCE(razorpay_subscriptions.current_start, EXCLUDED.current_start),
       current_end = COALESCE(razorpay_subscriptions.current_end, EXCLUDED.current_end),
       updated_at = CURRENT_TIMESTAMP`,
    [row.org_id ?? null, row.user_id, row.plan_code, externalId, now.toISOString(), end.toISOString(), paymentId]
  );
  return grantPlanToUser(String(row.user_id), String(row.plan_code));
}

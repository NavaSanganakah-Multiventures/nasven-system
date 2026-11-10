/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * AI Staff — per-recipient messaging guards
 *
 * Every "may we message this parent?" question lives here: opt-out, DPDP
 * consent, the per-day dedupe lookup and the audit-log write. Kept apart from
 * the pipeline so both files stay inside the Rule 12 budget.
 */

import crypto from 'crypto';
import { db } from '../../../core/db/pool';
import { logger } from '../../../core/observability/logger';
import { isWithinQuietHours } from '../policy.rules';
import type { DispatchChannel } from './messaging.transport';

export class DispatchError extends Error {
  constructor(public readonly code: string, message: string) {
    super(message);
    this.name = 'DispatchError';
  }
}

/** Pure guard: is the organisation's clock inside quiet hours right now? */
export const isQuietNow = (
  now: Date,
  settings: { quiet_hours_start: string; quiet_hours_end: string; timezone?: string }
): boolean =>
  isWithinQuietHours(now, settings.quiet_hours_start, settings.quiet_hours_end, settings.timezone);

/**
 * DPDP: a parent who revoked consent is never messaged. No row yet means the
 * message is operational (absence alert) and allowed; a row with granted=false
 * or a revoked_at blocks it.
 */
export const isConsentBlocked = (
  row?: { granted?: boolean; revoked_at?: string | null } | null
): boolean => {
  if (!row) return false;
  if (row.revoked_at) return true;
  return row.granted === false;
};

export type LogOutcome = 'OK' | 'DUPLICATE' | 'ERROR';

export class MessageGuards {
  public static async isOptedOut(
    orgId: string,
    phone: string,
    channel: DispatchChannel
  ): Promise<boolean> {
    const res = await db.query(
      `SELECT 1 FROM messaging_opt_outs
        WHERE org_id = $1 AND phone = $2 AND channel IN ($3, 'ALL') LIMIT 1`,
      [orgId, phone, channel]
    );
    return res.rows.length > 0;
  }

  public static async consentBlocks(
    orgId: string,
    phone: string,
    purpose: string
  ): Promise<boolean> {
    const res = await db.query(
      `SELECT granted, revoked_at FROM messaging_consents
        WHERE org_id = $1 AND phone = $2 AND purpose = $3
        ORDER BY granted_at DESC LIMIT 1`,
      [orgId, phone, purpose]
    );
    return isConsentBlocked(res.rows[0]);
  }

  public static async alreadySentToday(
    orgId: string,
    actionId: string,
    phone: string,
    templateKey: string,
    today: string
  ): Promise<boolean> {
    const res = await db.query(
      `SELECT 1 FROM message_dispatch_log
        WHERE org_id = $1 AND action_id = $2 AND recipient = $3
          AND template_key = $4 AND sent_on = $5 LIMIT 1`,
      [orgId, actionId, phone, templateKey, today]
    );
    return res.rows.length > 0;
  }

  public static async logDispatch(
    orgId: string,
    actionId: string,
    channel: DispatchChannel,
    recipient: string,
    templateKey: string,
    status: string,
    reason: string | undefined,
    providerRef: string | undefined,
    today: string
  ): Promise<LogOutcome> {
    try {
      await db.query(
        `INSERT INTO message_dispatch_log
           (id, org_id, action_id, channel, recipient, template_key, status, reason, provider_ref, sent_on)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)`,
        [
          crypto.randomUUID(),
          orgId,
          actionId,
          channel,
          recipient,
          templateKey,
          status,
          reason || null,
          providerRef || null,
          today,
        ]
      );
      return 'OK';
    } catch (err: any) {
      // 23505 = unique_violation: another run already logged this parent today.
      if (String(err?.code || '') === '23505') return 'DUPLICATE';
      logger.error('dispatch_log_insert_failed', {
        org_id: orgId,
        error: err?.message || 'unknown',
      });
      return 'ERROR';
    }
  }
}

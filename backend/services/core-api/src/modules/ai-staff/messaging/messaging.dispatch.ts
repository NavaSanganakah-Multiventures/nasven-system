/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * AI Staff — dispatch pipeline for READY actions
 *
 * Order of checks is the contract (Rule 14 §6 blast radius):
 *   action exists -> tool allowed -> action is READY -> kill switch -> quiet
 *   hours -> per-recipient: phone, opt-out, already-sent-today -> render -> send.
 *
 * Nothing here can send to a parent who opted out, twice in a day, outside the
 * organisation's clock, or while the kill switch is on.
 */

import crypto from 'crypto';
import { db } from '../../../core/db/pool';
import { logger } from '../../../core/observability/logger';
import { AutonomyService } from '../autonomy.service';
import { isWithinQuietHours } from '../policy.rules';
import { absenceRecipients, organisationName } from './messaging.recipients';
import { normalisePhone, renderTemplate } from './messaging.templates';
import { DispatchChannel, selectTransport } from './messaging.transport';

export const DISPATCHABLE_TOOLS = ['lms.send_absence_alert'] as const;
export const isDispatchableTool = (tool: string): boolean =>
  (DISPATCHABLE_TOOLS as readonly string[]).includes(tool);

export class DispatchError extends Error {
  constructor(public readonly code: string, message: string) {
    super(message);
    this.name = 'DispatchError';
  }
}

export interface DispatchOutcome {
  studentId: string;
  phone: string;
  status: 'SENT' | 'SIMULATED' | 'SKIPPED' | 'FAILED';
  reason?: string;
}

export interface DispatchSummary {
  actionId: string;
  tool: string;
  attempted: number;
  sent: number;
  skipped: number;
  failed: number;
  outcomes: DispatchOutcome[];
}

const MAX_PER_RUN = 200;

/** Pure guard used by the dispatcher and asserted by the suite. */
export const isQuietNow = (
  now: Date,
  settings: { quiet_hours_start: string; quiet_hours_end: string; timezone?: string }
): boolean =>
  isWithinQuietHours(now, settings.quiet_hours_start, settings.quiet_hours_end, settings.timezone);

export class MessagingDispatch {
  public static async dispatchAction(
    orgId: string,
    userId: string,
    actionId: string
  ): Promise<DispatchSummary> {
    const actionRes = await db.query(
      `SELECT action_id, tool, status FROM agent_actions WHERE org_id = $1 AND action_id = $2 LIMIT 1`,
      [orgId, actionId]
    );
    const action = actionRes.rows[0];
    if (!action) throw new DispatchError('ACTION_NOT_FOUND', 'Action is org ke andar nahi mili');
    if (!isDispatchableTool(String(action.tool))) {
      throw new DispatchError('TOOL_NOT_DISPATCHABLE', `"${action.tool}" abhi bhejne yogya nahi hai`);
    }
    if (String(action.status) === 'PENDING_APPROVAL') {
      throw new DispatchError('APPROVAL_REQUIRED', 'Pehle approval inbox se ise approve karein');
    }
    if (String(action.status) !== 'READY') {
      throw new DispatchError('ACTION_NOT_READY', `Action ka status "${action.status}" hai`);
    }

    const settings = await AutonomyService.getSettings(orgId);
    if (settings.kill_switch) throw new DispatchError('KILL_SWITCH_ON', 'AI Staff paused hai');
    if (isQuietNow(new Date(), settings)) {
      throw new DispatchError('QUIET_HOURS', 'Quiet hours chal rahe hain — subah bhejenge');
    }

    const recipients = await absenceRecipients(
      orgId,
      Math.min(settings.max_actions_per_day || MAX_PER_RUN, MAX_PER_RUN)
    );
    const school = await organisationName(orgId);
    const transport = selectTransport();
    const today = new Date().toISOString().slice(0, 10);
    const outcomes: DispatchOutcome[] = [];

    for (const recipient of recipients) {
      const phone = normalisePhone(recipient.phone);
      if (!phone) {
        outcomes.push({ studentId: recipient.studentId, phone: '', status: 'SKIPPED', reason: 'no phone' });
        continue;
      }
      if (await this.isOptedOut(orgId, phone, transport.channel)) {
        outcomes.push({ studentId: recipient.studentId, phone, status: 'SKIPPED', reason: 'opted out' });
        continue;
      }
      if (await this.alreadySentToday(orgId, actionId, phone, 'absence_alert', today)) {
        outcomes.push({ studentId: recipient.studentId, phone, status: 'SKIPPED', reason: 'already sent today' });
        continue;
      }

      let body: string;
      try {
        body = renderTemplate('absence_alert', {
          parent: recipient.parent,
          student: recipient.name,
          date: new Date().toLocaleDateString('en-IN'),
          school,
        });
      } catch (err: any) {
        outcomes.push({ studentId: recipient.studentId, phone, status: 'SKIPPED', reason: err.message });
        continue;
      }

      const result = await transport.send({ orgId, userId, to: phone, body });
      await this.logDispatch(orgId, actionId, transport.channel, phone, 'absence_alert', result.status, result.error, result.providerRef, today);
      outcomes.push({
        studentId: recipient.studentId,
        phone,
        status: result.status === 'FAILED' ? 'FAILED' : result.status,
        reason: result.error,
      });
    }

    const sent = outcomes.filter((o) => o.status === 'SENT' || o.status === 'SIMULATED').length;
    const failed = outcomes.filter((o) => o.status === 'FAILED').length;
    await db.query(
      `UPDATE agent_actions SET status = $3 WHERE org_id = $1 AND action_id = $2`,
      [orgId, actionId, sent > 0 ? 'SENT' : 'SKIPPED']
    );

    logger.info('pack_dispatched', {
      org_id: orgId,
      action_id: actionId,
      attempted: outcomes.length,
      sent,
      failed,
    });

    return {
      actionId,
      tool: String(action.tool),
      attempted: outcomes.length,
      sent,
      skipped: outcomes.filter((o) => o.status === 'SKIPPED').length,
      failed,
      outcomes,
    };
  }

  public static async addOptOut(
    orgId: string,
    userId: string,
    phone: string,
    channel: DispatchChannel | 'ALL' = 'ALL',
    reason?: string
  ): Promise<{ phone: string; channel: string }> {
    const normalised = normalisePhone(phone);
    if (normalised.length < 10) throw new DispatchError('INVALID_PHONE', 'Phone number valid nahi hai');
    await db.query(
      `INSERT INTO messaging_opt_outs (org_id, phone, channel, reason, created_by)
       VALUES ($1, $2, $3, $4, $5)
       ON CONFLICT (org_id, phone, channel) DO UPDATE SET reason = EXCLUDED.reason`,
      [orgId, normalised, channel, reason || null, userId]
    );
    return { phone: normalised, channel };
  }

  public static async listOptOuts(orgId: string) {
    const res = await db.query(
      `SELECT phone, channel, reason, created_at FROM messaging_opt_outs
        WHERE org_id = $1 ORDER BY created_at DESC LIMIT 200`,
      [orgId]
    );
    return res.rows;
  }

  public static async listLog(orgId: string, limit = 50) {
    const res = await db.query(
      `SELECT action_id, channel, recipient, template_key, status, reason, provider_ref, created_at
         FROM message_dispatch_log WHERE org_id = $1 ORDER BY created_at DESC LIMIT $2`,
      [orgId, Math.min(limit, 200)]
    );
    return res.rows;
  }

  private static async isOptedOut(orgId: string, phone: string, channel: DispatchChannel): Promise<boolean> {
    const res = await db.query(
      `SELECT 1 FROM messaging_opt_outs
        WHERE org_id = $1 AND phone = $2 AND channel IN ($3, 'ALL') LIMIT 1`,
      [orgId, phone, channel]
    );
    return res.rows.length > 0;
  }

  private static async alreadySentToday(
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

  private static async logDispatch(
    orgId: string,
    actionId: string,
    channel: DispatchChannel,
    recipient: string,
    templateKey: string,
    status: string,
    reason: string | undefined,
    providerRef: string | undefined,
    today: string
  ): Promise<void> {
    try {
      await db.query(
        `INSERT INTO message_dispatch_log
           (id, org_id, action_id, channel, recipient, template_key, status, reason, provider_ref, sent_on)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)`,
        [crypto.randomUUID(), orgId, actionId, channel, recipient, templateKey, status, reason || null, providerRef || null, today]
      );
    } catch (err: any) {
      // The unique index is the real dedupe; a race here just means it was sent.
      logger.warn('dispatch_log_insert_failed', { org_id: orgId, error: err?.message || 'unknown' });
    }
  }
}

/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * AI Staff — dispatch pipeline for READY actions
 *
 * Order of checks is the contract (Rule 14 §6 blast radius):
 *   action exists -> tool allowed -> action is READY -> kill switch -> quiet
 *   hours -> per recipient: phone, opt-out, consent, already-sent-today ->
 *   render -> send -> audit log.
 *
 * Per-recipient questions live in `messaging.guards.ts`; this file is the
 * pipeline and the reporting.
 */

import { db } from '../../../core/db/pool';
import { logger } from '../../../core/observability/logger';
import { AutonomyService } from '../autonomy.service';
import { localDateDisplay, localDateString } from '../../../core/time/org-clock';
import { organisationName } from './messaging.recipients';
import { normalisePhone, renderTemplate } from './messaging.templates';
import { DispatchChannel, selectTransport } from './messaging.transport';
import { DispatchError, isQuietNow, MessageGuards } from './messaging.guards';
import { findPack, isDispatchableTool, PackDefinition } from './messaging.packs';

export { DispatchError, isConsentBlocked, isQuietNow } from './messaging.guards';

// The dispatcher is pack-agnostic: the tool name decides recipients + template.
export { isDispatchableTool } from './messaging.packs';

export interface DispatchOutcome {
  entityId: string;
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
    const pack: PackDefinition | undefined = findPack(String(action.tool));
    if (!pack) {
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

    const recipients = await pack.recipients(
      orgId,
      Math.min(settings.max_actions_per_day || MAX_PER_RUN, MAX_PER_RUN)
    );
    const school = await organisationName(orgId);
    const transport = selectTransport();
    // The dedupe key must roll over at the organisation's midnight, not UTC's.
    const today = localDateString(new Date(), settings.timezone);
    const outcomes: DispatchOutcome[] = [];

    for (const recipient of recipients) {
      const phone = normalisePhone(recipient.phone);
      if (!phone) {
        outcomes.push({ entityId: recipient.entityId, phone: '', status: 'SKIPPED', reason: 'no phone' });
        continue;
      }
      if (await MessageGuards.isOptedOut(orgId, phone, transport.channel)) {
        outcomes.push({ entityId: recipient.entityId, phone, status: 'SKIPPED', reason: 'opted out' });
        continue;
      }
      if (await MessageGuards.consentBlocks(orgId, phone, pack.purpose)) {
        outcomes.push({ entityId: recipient.entityId, phone, status: 'SKIPPED', reason: 'consent revoked' });
        continue;
      }
      if (await MessageGuards.alreadySentToday(orgId, actionId, phone, pack.templateKey, today)) {
        outcomes.push({ entityId: recipient.entityId, phone, status: 'SKIPPED', reason: 'already sent today' });
        continue;
      }

      let body: string;
      try {
        body = renderTemplate(
          pack.templateKey,
          pack.vars(recipient, {
            // Same clock as the dedupe key above — the body must not show a
            // different day than the one the per-day index uses.
            date: localDateDisplay(new Date(), settings.timezone),
            school,
          })
        );
      } catch (err: any) {
        outcomes.push({ entityId: recipient.entityId, phone, status: 'SKIPPED', reason: err.message });
        continue;
      }

      const result = await transport.send({ orgId, userId, to: phone, body });
      const logged = await MessageGuards.logDispatch(
        orgId,
        actionId,
        transport.channel,
        phone,
        pack.templateKey,
        result.status,
        result.error,
        result.providerRef,
        today
      );

      if (logged === 'DUPLICATE') {
        // Another run won the race for this parent; the unique index is the truth.
        outcomes.push({ entityId: recipient.entityId, phone, status: 'SKIPPED', reason: 'already sent today' });
        continue;
      }

      outcomes.push({
        entityId: recipient.entityId,
        phone,
        status: result.status === 'FAILED' ? 'FAILED' : result.status,
        reason: logged === 'ERROR' ? 'audit log failed' : result.error,
      });
    }

    const sent = outcomes.filter((o) => o.status === 'SENT' || o.status === 'SIMULATED').length;
    const failed = outcomes.filter((o) => o.status === 'FAILED').length;
    const actionStatus =
      failed > 0 ? (sent > 0 ? 'PARTIAL' : 'FAILED') : sent > 0 ? 'SENT' : 'SKIPPED';

    await db.query(
      `UPDATE agent_actions SET status = $3 WHERE org_id = $1 AND action_id = $2`,
      [orgId, actionId, actionStatus]
    );

    logger.info('pack_dispatched', {
      org_id: orgId,
      action_id: actionId,
      attempted: outcomes.length,
      sent,
      failed,
      action_status: actionStatus,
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
}

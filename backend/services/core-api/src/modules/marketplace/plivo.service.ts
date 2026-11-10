/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Plivo Telephony & SMS Service
 * Rule 12 — Sub-250 Lines Modular Architecture | Rule 13 — Zero-Impact Extensibility
 */

import { db } from '../../core/db/pool';
import { CryptoEngine } from '../../core/security/crypto';
import { PlivoVoiceProvider } from './providers/plivo-voice.provider';
import { PlivoSmsProvider } from './providers/plivo-sms.provider';
import {
  asContactId,
  resolveContactIdByPhone,
} from '../../core/mesh/contact-resolver';

export { asContactId };

/**
 * The mesh link for a telephony row: an explicit `contactId` when it is a real
 * UUID, otherwise the contact that owns this phone number (indexed lookup).
 * A lead/deal id is never written here — a UUID-shaped lead id would satisfy the
 * FK *format* and then fail the FK *constraint* (23503) after the call is already
 * bridged, losing the log.
 */
const meshContactId = async (
  orgId: string,
  contactId?: string | null,
  phone?: string | null
): Promise<string | null> => asContactId(contactId) || (await resolveContactIdByPhone(orgId, phone));

export class PlivoService {
  private static voiceProvider = new PlivoVoiceProvider();
  private static smsProvider = new PlivoSmsProvider();

  private static async getPlivoConfig(orgId: string) {
    const res = await db.query(
      `SELECT oe.id, oe.config_encrypted, oe.is_enabled, oe.extension_id
       FROM organization_extensions oe
       JOIN marketplace_extensions me ON me.id = oe.extension_id
       WHERE oe.org_id = $1 AND me.slug = 'plivo-voice-sms'`,
      [orgId]
    );

    if (res.rows.length === 0) {
      throw new Error("Plivo extension ('plivo-voice-sms') is not installed in this organization");
    }
    const row = res.rows[0];
    if (!row.is_enabled) {
      throw new Error("Plivo extension is currently disabled for this organization");
    }

    const decrypted = JSON.parse(CryptoEngine.decryptAes256Gcm(row.config_encrypted));
    return { extensionId: row.extension_id, config: decrypted };
  }

  public static async bridgeCall(
    orgId: string,
    _userId: string,
    payload: { agentPhone: string; contactPhone: string; greeting?: string; record?: boolean; contactId?: string; leadId?: string }
  ) {
    const { extensionId, config } = await this.getPlivoConfig(orgId);
    const callResult = await this.voiceProvider.bridgeCall(config, {
      ...payload,
      orgId,
    });

    await db.query(
      `INSERT INTO extension_activity_logs (
        org_id, extension_id, contact_id, channel, direction, sender, recipient,
        status, duration_seconds, external_reference_id, payload_summary
      ) VALUES ($1, $2, $3, 'VOICE_CALL', 'OUTBOUND', $4, $5, 'INITIATED', 0, $6, $7)`,
      [
        orgId,
        extensionId,
        await meshContactId(orgId, payload.contactId, payload.contactPhone),
        payload.agentPhone,
        payload.contactPhone,
        callResult.callUuid,
        JSON.stringify({ leadId: payload.leadId, bridged: true, record: payload.record ?? true }),
      ]
    );

    return callResult;
  }

  public static async sendSms(
    orgId: string,
    _userId: string,
    payload: { to: string; text: string; from?: string; contactId?: string; leadId?: string }
  ) {
    const { extensionId, config } = await this.getPlivoConfig(orgId);
    const msgResult = await this.smsProvider.sendMessage(config, {
      to: payload.to,
      body: payload.text,
      mediaUrl: payload.from,
      leadId: payload.leadId,
    });

    await db.query(
      `INSERT INTO extension_activity_logs (
        org_id, extension_id, contact_id, channel, direction, sender, recipient,
        status, duration_seconds, external_reference_id, payload_summary
      ) VALUES ($1, $2, $3, 'SMS', 'OUTBOUND', $4, $5, 'SENT', 0, $6, $7)`,
      [
        orgId,
        extensionId,
        await meshContactId(orgId, payload.contactId, payload.to),
        payload.from || config.defaultCallerId || '+910000000000',
        payload.to,
        msgResult.messageId,
        JSON.stringify({ leadId: payload.leadId, text: payload.text }),
      ]
    );

    return msgResult;
  }

  public static async handleHangupWebhook(payload: Record<string, any>) {
    const callUuid = payload.CallUUID || payload.call_uuid;
    const duration = Number(payload.Duration || payload.duration || 0);
    const hangupCause = payload.HangupCause || payload.hangup_cause || 'NORMAL_CLEARING';

    if (!callUuid) return { processed: false };

    await db.query(
      `UPDATE extension_activity_logs
       SET status = 'COMPLETED',
           duration_seconds = GREATEST(duration_seconds, $1),
           payload_summary = payload_summary || $2::jsonb
       WHERE external_reference_id = $3`,
      [duration, JSON.stringify({ hangupCause }), callUuid]
    );

    return { processed: true, callUuid };
  }

  public static async handleRecordingWebhook(payload: Record<string, any>) {
    const callUuid = payload.CallUUID || payload.call_uuid;
    const recordUrl = payload.RecordUrl || payload.record_url;
    const duration = Number(payload.RecordingDuration || payload.recording_duration || 0);

    if (!callUuid || !recordUrl) return { processed: false };

    await db.query(
      `UPDATE extension_activity_logs
       SET recording_url = $1,
           duration_seconds = GREATEST(duration_seconds, $2)
       WHERE external_reference_id = $3`,
      [recordUrl, duration, callUuid]
    );

    return { processed: true, callUuid, recordUrl };
  }

  public static async handleInboundSmsWebhook(payload: Record<string, any>) {
    const from = payload.From || payload.from;
    const to = payload.To || payload.to;
    const text = payload.Text || payload.text || '';
    const messageUuid = payload.MessageUUID || payload.message_uuid;

    if (!from || !messageUuid) return { processed: false };

    // Idempotency guard
    const exists = await db.query('SELECT id FROM extension_activity_logs WHERE external_reference_id = $1', [messageUuid]);
    if (exists.rows.length > 0) return { processed: true, idempotent: true };

    // Match org by extension
    const extRes = await db.query(
      `SELECT oe.org_id, oe.extension_id
       FROM organization_extensions oe
       JOIN marketplace_extensions me ON me.id = oe.extension_id
       WHERE me.slug = 'plivo-voice-sms' AND oe.is_enabled = TRUE
       LIMIT 1`
    );

    if (extRes.rows.length === 0) return { processed: false, reason: 'No active Plivo tenant found' };
    const { org_id: orgId, extension_id: extensionId } = extRes.rows[0];

    await db.query(
      `INSERT INTO extension_activity_logs (
        org_id, extension_id, channel, direction, sender, recipient,
        status, duration_seconds, external_reference_id, payload_summary
      ) VALUES ($1, $2, 'SMS', 'INBOUND', $3, $4, 'DELIVERED', 0, $5, $6)`,
      [orgId, extensionId, from, to, messageUuid, JSON.stringify({ text })]
    );

    return { processed: true, messageUuid };
  }

  public static async getCallHistory(orgId: string, limit = 50) {
    const res = await db.query(
      `SELECT id, channel, direction, sender, recipient, status,
              duration_seconds AS "durationSeconds", external_reference_id AS "externalRefId",
              recording_url AS "recordingUrl", payload_summary AS "payloadSummary",
              created_at AS "createdAt"
       FROM extension_activity_logs
       WHERE org_id = $1 AND channel IN ('VOICE_CALL', 'SMS')
       ORDER BY created_at DESC
       LIMIT $2`,
      [orgId, limit]
    );
    return res.rows;
  }
}

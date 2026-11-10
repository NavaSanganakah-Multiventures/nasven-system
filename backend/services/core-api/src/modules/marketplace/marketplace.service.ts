/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Marketplace & Extension Core Service
 * Rule 12 — Sub-250 Lines Modular Implementation | Rule 13 — Zero-Impact Architecture
 */

import crypto from 'node:crypto';
import { db } from '../../core/db/pool';
import { safeCompare } from '../../core/security/ip-guard';
import { CryptoEngine } from '../../core/security/crypto';
import { ExtensionProviderRegistry } from './providers';
import { SendMessagePayload, InitiateCallPayload, MessageResult, CallResult } from './marketplace.types';

export class MarketplaceService {
  public static async getCatalog() {
    const res = await db.query(
      `SELECT id, slug, name, category, provider, description, icon_url AS "iconUrl",
              required_fields AS "requiredFields", is_active AS "isActive", created_at AS "createdAt"
       FROM marketplace_extensions
       WHERE is_active = TRUE
       ORDER BY name ASC`
    );
    return res.rows;
  }

  public static async getInstalledExtensions(orgId: string) {
    const res = await db.query(
      `SELECT oe.id, oe.org_id AS "orgId", oe.extension_id AS "extensionId", oe.config_encrypted,
              me.slug, me.name, me.category, me.provider, me.icon_url AS "iconUrl",
              oe.is_enabled AS "isEnabled", oe.webhook_secret AS "webhookSecret",
              oe.installed_at AS "installedAt", oe.updated_at AS "updatedAt"
       FROM organization_extensions oe
       JOIN marketplace_extensions me ON me.id = oe.extension_id
       WHERE oe.org_id = $1
       ORDER BY me.name ASC`,
      [orgId]
    );

    return res.rows.map((row: any) => {
      const maskedConfig: Record<string, string> = {};
      try {
        const decrypted = JSON.parse(CryptoEngine.decryptAes256Gcm(row.config_encrypted));
        for (const [k, v] of Object.entries(decrypted)) {
          if (typeof v === 'string') {
            maskedConfig[k] = v.length > 4 ? `••••••••${v.slice(-4)}` : '••••••••';
          }
        }
      } catch {
        // Fallback
      }
      const { config_encrypted, ...cleanRow } = row;
      return { ...cleanRow, hasConfig: true, maskedConfig };
    });
  }

  public static async getStats(orgId: string) {
    const extCount = await db.query('SELECT count(*) FROM marketplace_extensions WHERE is_active = TRUE');
    const instCount = await db.query('SELECT count(*) FROM organization_extensions WHERE org_id = $1 AND is_enabled = TRUE', [orgId]);
    const msgCount = await db.query("SELECT count(*) FROM extension_activity_logs WHERE org_id = $1 AND channel IN ('WHATSAPP', 'ARATTAI')", [orgId]);
    const callCount = await db.query("SELECT count(*) FROM extension_activity_logs WHERE org_id = $1 AND channel = 'VOICE_CALL'", [orgId]);
    const hookCount = await db.query("SELECT count(*) FROM extension_activity_logs WHERE org_id = $1 AND direction = 'INBOUND'", [orgId]);

    return {
      totalCatalog: Number(extCount.rows[0]?.count || 0),
      activeInstalled: Number(instCount.rows[0]?.count || 0),
      messagesDispatched: Number(msgCount.rows[0]?.count || 0),
      voiceCallsConnected: Number(callCount.rows[0]?.count || 0),
      webhooksIngested: Number(hookCount.rows[0]?.count || 0),
    };
  }

  public static async installExtension(orgId: string, userId: string, slug: string, rawConfig: Record<string, any>) {
    const extRes = await db.query('SELECT id, slug, name FROM marketplace_extensions WHERE slug = $1 AND is_active = TRUE', [slug]);
    if (extRes.rows.length === 0) throw new Error(`Marketplace extension '${slug}' not found`);
    const extension = extRes.rows[0];

    const encrypted = CryptoEngine.encryptAes256Gcm(JSON.stringify(rawConfig));
    const webhookSecret = rawConfig.webhookSecret || CryptoEngine.generateSecureToken(16);

    const res = await db.query(
      `INSERT INTO organization_extensions (org_id, extension_id, is_enabled, config_encrypted, webhook_secret, installed_by, updated_at)
       VALUES ($1, $2, TRUE, $3, $4, $5, CURRENT_TIMESTAMP)
       ON CONFLICT (org_id, extension_id) DO UPDATE
       SET is_enabled = TRUE, config_encrypted = $3, webhook_secret = $4, updated_at = CURRENT_TIMESTAMP
       RETURNING id, org_id AS "orgId", extension_id AS "extensionId", is_enabled AS "isEnabled", webhook_secret AS "webhookSecret"`,
      [orgId, extension.id, encrypted, webhookSecret, userId]
    );
    return { ...res.rows[0], slug: extension.slug, name: extension.name };
  }

  public static async uninstallExtension(orgId: string, slug: string) {
    const res = await db.query(
      `DELETE FROM organization_extensions oe
       USING marketplace_extensions me
       WHERE oe.extension_id = me.id AND oe.org_id = $1 AND me.slug = $2
       RETURNING oe.id`,
      [orgId, slug]
    );
    if (res.rowCount === 0) throw new Error(`Extension '${slug}' is not installed in this organization`);
    return { success: true };
  }

  public static async toggleExtension(orgId: string, slug: string, isEnabled: boolean) {
    const res = await db.query(
      `UPDATE organization_extensions oe
       SET is_enabled = $3, updated_at = CURRENT_TIMESTAMP
       FROM marketplace_extensions me
       WHERE oe.extension_id = me.id AND oe.org_id = $1 AND me.slug = $2
       RETURNING oe.id, oe.is_enabled AS "isEnabled"`,
      [orgId, slug, isEnabled]
    );
    if (res.rowCount === 0) throw new Error(`Extension '${slug}' not found or not installed`);
    return res.rows[0];
  }

  public static async sendMessage(orgId: string, targetSlug: string | undefined, payload: SendMessagePayload): Promise<MessageResult> {
    const query = targetSlug
      ? `SELECT oe.id, oe.config_encrypted, me.id AS extension_id, me.slug
         FROM organization_extensions oe
         JOIN marketplace_extensions me ON me.id = oe.extension_id
         WHERE oe.org_id = $1 AND oe.is_enabled = TRUE AND me.slug = $2`
      : `SELECT oe.id, oe.config_encrypted, me.id AS extension_id, me.slug
         FROM organization_extensions oe
         JOIN marketplace_extensions me ON me.id = oe.extension_id
         WHERE oe.org_id = $1 AND oe.is_enabled = TRUE AND me.category = 'MESSAGING'
         ORDER BY oe.updated_at DESC LIMIT 1`;
    const params = targetSlug ? [orgId, targetSlug] : [orgId];
    const row = (await db.query(query, params)).rows[0];

    if (!row) throw new Error(`No enabled messaging extension found (${targetSlug || 'MESSAGING'}). Install via Marketplace.`);
    const provider = ExtensionProviderRegistry.getMessagingProvider(row.slug);
    if (!provider) throw new Error(`Unsupported messaging provider '${row.slug}'`);

    const config = JSON.parse(CryptoEngine.decryptAes256Gcm(row.config_encrypted));
    const result = await provider.sendMessage(config, payload);

    await db.query(
      `INSERT INTO extension_activity_logs
       (org_id, extension_id, channel, direction, recipient, status, external_reference_id, payload_summary)
       VALUES ($1, $2, $3, 'OUTBOUND', $4, $5, $6, $7)`,
      [orgId, row.extension_id, row.slug.includes('whatsapp') ? 'WHATSAPP' : 'ARATTAI', payload.to, result.status, result.messageId, JSON.stringify(payload)]
    );
    return result;
  }

  public static async initiateCall(orgId: string, targetSlug: string | undefined, payload: InitiateCallPayload): Promise<CallResult> {
    const slug = targetSlug || 'plivo-voice-sms';
    const row = (await db.query(
      `SELECT oe.id, oe.config_encrypted, me.id AS extension_id, me.slug
       FROM organization_extensions oe
       JOIN marketplace_extensions me ON me.id = oe.extension_id
       WHERE oe.org_id = $1 AND oe.is_enabled = TRUE AND me.slug = $2`,
      [orgId, slug]
    )).rows[0];

    if (!row) throw new Error(`Telephony extension '${slug}' is not installed or enabled in this organization`);
    const provider = ExtensionProviderRegistry.getVoiceProvider(row.slug);
    if (!provider) throw new Error(`Unsupported voice provider '${row.slug}'`);

    const config = JSON.parse(CryptoEngine.decryptAes256Gcm(row.config_encrypted));
    const result = await provider.makeCall(config, payload);

    await db.query(
      `INSERT INTO extension_activity_logs
       (org_id, extension_id, channel, direction, recipient, status, external_reference_id, payload_summary)
       VALUES ($1, $2, 'VOICE_CALL', 'OUTBOUND', $3, $4, $5, $6)`,
      [orgId, row.extension_id, payload.to, result.status, result.callUuid, JSON.stringify(payload)]
    );
    return result;
  }

  public static async getActivityLogs(orgId: string, limit = 50, offset = 0) {
    const res = await db.query(
      `SELECT eal.id, eal.channel, eal.direction, eal.recipient, eal.sender, eal.status,
              eal.duration_seconds AS "durationSeconds", eal.external_reference_id AS "externalRefId",
              eal.payload_summary AS "payloadSummary", eal.created_at AS "createdAt",
              me.name AS "extensionName", me.slug AS "extensionSlug"
       FROM extension_activity_logs eal
       JOIN marketplace_extensions me ON me.id = eal.extension_id
       WHERE eal.org_id = $1
       ORDER BY eal.created_at DESC LIMIT $2 OFFSET $3`,
      [orgId, limit, offset]
    );
    return res.rows;
  }

  public static async handleInboundWebhook(slug: string, headers: Record<string, string>, rawBody: string, body: any) {
    const ext = (await db.query('SELECT id, slug, category FROM marketplace_extensions WHERE slug = $1', [slug])).rows[0];
    if (!ext) return { ignored: true, reason: 'Unknown extension slug' };

    const provider = ExtensionProviderRegistry.getMessagingProvider(slug);
    if (!provider) return { ignored: true, reason: 'No messaging provider registered' };

    const parsed = provider.parseInboundWebhook(body);
    if (!parsed) return { ignored: true, reason: 'Unrecognized inbound payload format' };

    // Idempotency check: avoid duplicate message ingestion
    const dup = await db.query('SELECT id FROM extension_activity_logs WHERE external_reference_id = $1 LIMIT 1', [parsed.messageId]);
    if (dup.rows.length > 0) return { processed: true, duplicate: true, messageId: parsed.messageId };

    // Security review M8: the caller must prove which tenant it belongs to.
    // We verify an HMAC-SHA256 signature (or the tenant's shared webhook
    // secret) against EVERY organization that has the extension enabled, and
    // attribute the payload to the tenant whose credential actually matched —
    // never to "whichever org enabled it most recently".
    const candidates = (await db.query(
      `SELECT org_id, webhook_secret FROM organization_extensions
       WHERE extension_id = $1 AND is_enabled = TRUE AND webhook_secret IS NOT NULL`,
      [ext.id]
    )).rows;

    if (candidates.length === 0) return { ignored: true, reason: 'No organization has this extension active' };

    const orgExt = candidates.find((row: any) =>
      verifyWebhookSignature(row.webhook_secret, headers, rawBody)
    );

    if (!orgExt) {
      return { unauthorized: true, reason: 'Webhook signature verification failed' };
    }

    await db.query(
      `INSERT INTO extension_activity_logs
       (org_id, extension_id, channel, direction, sender, status, external_reference_id, payload_summary)
       VALUES ($1, $2, $3, 'INBOUND', $4, 'DELIVERED', $5, $6)`,
      [orgExt.org_id, ext.id, slug.includes('whatsapp') ? 'WHATSAPP' : 'ARATTAI', parsed.senderPhone, parsed.messageId, JSON.stringify(parsed)]
    );

    return { processed: true, messageId: parsed.messageId };
  }
}

/**
 * Verifies an inbound webhook against a tenant's stored secret.
 * Supports the Meta/GitHub `X-Hub-Signature-256: sha256=<hmac>` scheme and a
 * constant-time shared-secret header for providers that do not sign.
 */
function verifyWebhookSignature(
  secret: string | null,
  headers: Record<string, string>,
  rawBody: string
): boolean {
  if (!secret) return false;

  const providedSecret = headers['x-webhook-secret'] || headers['x-nasven-webhook-secret'];
  if (providedSecret && safeCompare(providedSecret, secret)) return true;

  const signature =
    headers['x-hub-signature-256'] || headers['x-signature-256'] || headers['x-webhook-signature'];
  if (!signature) return false;

  const provided = signature.startsWith('sha256=') ? signature.slice('sha256='.length) : signature;
  const expected = crypto.createHmac('sha256', secret).update(rawBody || '', 'utf8').digest('hex');
  return safeCompare(provided.trim().toLowerCase(), expected);
}

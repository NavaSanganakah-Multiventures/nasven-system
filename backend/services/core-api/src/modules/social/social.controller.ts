/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Social & Omnichannel Inbox Controller (WhatsApp, Meta, WebChat)
 */

import crypto from 'node:crypto';
import { Context } from 'hono';
import { db } from '../../core/db/pool';
import { env } from '../../core/config/env';
import { safeCompare } from '../../core/security/ip-guard';
import { publicErrorMessage } from '../../core/http/error-response';

export class SocialController {
  public static async listConversations(c: Context) {
    const orgId = c.get('orgId') || c.get('user')?.orgId;

    try {
      const res = await db.query(
        'SELECT * FROM social_conversations WHERE org_id = $1 ORDER BY last_message_at DESC LIMIT 50',
        [orgId]
      );
      return c.json({ success: true, data: res.rows });
    } catch (err: any) {
      return c.json({ success: false, error: { code: 'FETCH_FAILED', message: publicErrorMessage(err) } }, 500);
    }
  }

  public static async listMessages(c: Context) {
    const orgId = c.get('orgId') || c.get('user')?.orgId;
    const conversationId = c.req.param('conversationId');

    try {
      const res = await db.query(
        'SELECT * FROM social_messages WHERE org_id = $1 AND conversation_id = $2 ORDER BY created_at ASC',
        [orgId, conversationId]
      );
      return c.json({ success: true, data: res.rows });
    } catch (err: any) {
      return c.json({ success: false, error: { code: 'FETCH_FAILED', message: publicErrorMessage(err) } }, 500);
    }
  }

  public static async sendMessage(c: Context) {
    const orgId = c.get('orgId') || c.get('user')?.orgId;
    const conversationId = c.req.param('conversationId');
    const body = await c.req.json();

    if (!body.content) {
      return c.json({ success: false, error: { code: 'INVALID_INPUT', message: 'content is required' } }, 400);
    }

    try {
      const msgRes = await db.query(
        `INSERT INTO social_messages (org_id, conversation_id, sender_type, message_type, content, status)
         VALUES ($1, $2, $3, $4, $5, $6) RETURNING *`,
        [orgId, conversationId, 'AGENT', body.messageType || 'TEXT', body.content, 'SENT']
      );

      await db.query(
        `UPDATE social_conversations SET last_message = $1, last_message_at = NOW() WHERE id = $2 AND org_id = $3`,
        [body.content, conversationId, orgId]
      );

      return c.json({ success: true, data: msgRes.rows[0] }, 201);
    } catch (err: any) {
      return c.json({ success: false, error: { code: 'SEND_FAILED', message: publicErrorMessage(err) } }, 500);
    }
  }

  public static async verifyWebhook(c: Context) {
    const mode = c.req.query('hub.mode');
    const token = c.req.query('hub.verify_token');
    const challenge = c.req.query('hub.challenge');

    // Review L1: no hardcoded fallback. An unset token fails closed.
    const expectedToken = env.META_VERIFY_TOKEN;
    if (!expectedToken) {
      console.error('[META-WEBHOOK] META_VERIFY_TOKEN is not configured — verification refused.');
      return c.text('Forbidden', 403);
    }

    if (mode === 'subscribe' && typeof token === 'string' && safeCompare(token, expectedToken)) {
      return c.text(challenge || 'ok', 200);
    }
    return c.text('Forbidden', 403);
  }

  public static async receiveWebhook(c: Context) {
    // Review L1: verify Meta's X-Hub-Signature-256 before trusting the payload.
    const rawBody = await c.req.text();
    const signature = c.req.header('x-hub-signature-256') || '';
    const appSecret = env.META_APP_SECRET;

    if (!appSecret) {
      console.error('[META-WEBHOOK] META_APP_SECRET is not configured — payload rejected.');
      return c.text('Forbidden', 403);
    }

    const provided = signature.startsWith('sha256=') ? signature.slice('sha256='.length) : signature;
    const expected = crypto.createHmac('sha256', appSecret).update(rawBody, 'utf8').digest('hex');
    if (!provided || !safeCompare(provided.trim().toLowerCase(), expected)) {
      return c.text('Forbidden', 403);
    }

    let body: any = {};
    try {
      body = JSON.parse(rawBody || '{}');
    } catch {
      return c.text('Bad Request', 400);
    }
    console.log('[META-WEBHOOK-EVENT] received', body?.object || 'unknown');

    // Acknowledge receipt immediately to comply with Meta 3-second SLA
    return c.json({ success: true, status: 'EVENT_RECEIVED' });
  }

  public static async broadcast(c: Context) {
    const orgId = c.get('orgId') || c.get('user')?.orgId;
    const body = await c.req.json();

    if (!body.templateId || !Array.isArray(body.recipients)) {
      return c.json({ success: false, error: { code: 'INVALID_INPUT', message: 'templateId and recipients[] required' } }, 400);
    }

    return c.json({
      success: true,
      data: {
        broadcastId: `bc_${Date.now()}`,
        status: 'DISPATCHED',
        recipientCount: body.recipients.length,
        orgId,
      },
    });
  }
}

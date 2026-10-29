/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Social & Omnichannel Inbox Controller (WhatsApp, Meta, WebChat)
 */

import { Context } from 'hono';
import { db } from '../../core/db/pool';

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
      return c.json({ success: false, error: { code: 'FETCH_FAILED', message: err.message } }, 500);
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
      return c.json({ success: false, error: { code: 'FETCH_FAILED', message: err.message } }, 500);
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
      return c.json({ success: false, error: { code: 'SEND_FAILED', message: err.message } }, 500);
    }
  }

  public static async verifyWebhook(c: Context) {
    const mode = c.req.query('hub.mode');
    const token = c.req.query('hub.verify_token');
    const challenge = c.req.query('hub.challenge');

    const expectedToken = process.env.META_VERIFY_TOKEN || 'nasven_meta_webhook_secure_2026';

    if (mode === 'subscribe' && token === expectedToken) {
      return c.text(challenge || 'ok', 200);
    }
    return c.text('Forbidden', 403);
  }

  public static async receiveWebhook(c: Context) {
    const body = await c.req.json();
    console.log('[META-WEBHOOK-EVENT]', JSON.stringify(body).slice(0, 200));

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

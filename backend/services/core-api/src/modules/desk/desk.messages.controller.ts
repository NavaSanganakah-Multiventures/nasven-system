/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Desk Messages Controller - Direct Local PostgreSQL Engine
 * Ticket Replies, Audit Trails & Internal Support Notes
 */

import { Context } from 'hono';
import { db } from '../../core/db/pool';
import { publicErrorMessage } from '../../core/http/error-response';

export class DeskMessagesController {
  public static async listMessages(c: Context) {
    const orgId = c.get('orgId') || c.get('user')?.orgId;
    const ticketId = c.req.param('id');

    try {
      // 1. Verify ticket belongs to organization
      const ticketRes = await db.query(
        'SELECT id FROM desk_tickets WHERE org_id = $1 AND id = $2',
        [orgId, ticketId]
      );

      if (ticketRes.rows.length === 0) {
        return c.json({ success: false, error: { code: 'NOT_FOUND', message: 'Ticket not found' } }, 404);
      }

      // 2. Fetch messages with sender metadata
      const res = await db.query(
        `SELECT 
           m.id, m.org_id, m.ticket_id, m.sender_id, m.message, 
           m.is_internal, m.created_at,
           u.full_name AS sender_name,
           u.email AS sender_email
         FROM desk_ticket_messages m
         LEFT JOIN users u ON m.sender_id = u.id
         WHERE m.org_id = $1 AND m.ticket_id = $2
         ORDER BY m.created_at ASC`,
        [orgId, ticketId]
      );

      return c.json({
        success: true,
        data: {
          total: res.rows.length,
          messages: res.rows,
        },
      });
    } catch (err: any) {
      return c.json({ success: false, error: { code: 'QUERY_FAILED', message: publicErrorMessage(err) } }, 500);
    }
  }

  public static async createMessage(c: Context) {
    const orgId = c.get('orgId') || c.get('user')?.orgId;
    const ticketId = c.req.param('id');
    const senderId = c.get('user')?.userId;
    const body = await c.req.json();

    if (!body.message || !body.message.trim()) {
      return c.json({ success: false, error: { code: 'INVALID_INPUT', message: 'message is required' } }, 400);
    }

    try {
      // 1. Verify ticket exists
      const ticketRes = await db.query(
        'SELECT id FROM desk_tickets WHERE org_id = $1 AND id = $2',
        [orgId, ticketId]
      );

      if (ticketRes.rows.length === 0) {
        return c.json({ success: false, error: { code: 'NOT_FOUND', message: 'Ticket not found' } }, 404);
      }

      // 2. Insert message
      const res = await db.query(
        `INSERT INTO desk_ticket_messages (org_id, ticket_id, sender_id, message, is_internal)
         VALUES ($1, $2, $3, $4, $5)
         RETURNING *`,
        [orgId, ticketId, senderId, body.message.trim(), Boolean(body.isInternal)]
      );

      // 3. Touch ticket updated_at
      await db.query(
        'UPDATE desk_tickets SET updated_at = CURRENT_TIMESTAMP WHERE org_id = $1 AND id = $2',
        [orgId, ticketId]
      );

      return c.json({ success: true, data: res.rows[0] }, 201);
    } catch (err: any) {
      return c.json({ success: false, error: { code: 'INSERT_FAILED', message: publicErrorMessage(err) } }, 500);
    }
  }
}

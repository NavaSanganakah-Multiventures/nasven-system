/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Desk Controller - Support & Helpdesk Engine
 * Live PostgreSQL 17 Direct Queries
 */

import { Context } from 'hono';
import { db } from '../../core/db/pool';

export class DeskController {
  public static async listTickets(c: Context) {
    const orgId = c.get('orgId') || c.get('user')?.orgId;
    try {
      const res = await db.query(
        `SELECT * FROM desk_tickets WHERE org_id = $1 ORDER BY created_at DESC`,
        [orgId]
      );
      return c.json({ success: true, data: { total: res.rows.length, tickets: res.rows } });
    } catch (err: any) {
      return c.json({ success: false, error: { code: 'QUERY_FAILED', message: err.message } }, 500);
    }
  }

  public static async getTicket(c: Context) {
    const orgId = c.get('orgId') || c.get('user')?.orgId;
    const id = c.req.param('id') || '';

    try {
      const res = await db.query(
        'SELECT * FROM desk_tickets WHERE org_id = $1 AND id = $2',
        [orgId, id]
      );
      if (res.rows.length === 0) {
        return c.json({ success: false, error: { code: 'NOT_FOUND', message: 'Ticket not found' } }, 404);
      }
      return c.json({ success: true, data: res.rows[0] });
    } catch (err: any) {
      return c.json({ success: false, error: { code: 'QUERY_FAILED', message: err.message } }, 500);
    }
  }

  public static async createTicket(c: Context) {
    const orgId = c.get('orgId') || c.get('user')?.orgId;
    const creatorId = c.get('user')?.userId;
    const body = await c.req.json();

    if (!body.subject) {
      return c.json(
        { success: false, error: { code: 'INVALID_INPUT', message: 'subject is required' } },
        400
      );
    }

    try {
      const res = await db.query(
        `INSERT INTO desk_tickets (org_id, creator_id, subject, priority, status)
         VALUES ($1, $2, $3, $4, 'OPEN')
         RETURNING *`,
        [orgId, creatorId, body.subject, body.priority || 'MEDIUM']
      );
      return c.json({ success: true, data: res.rows[0] }, 201);
    } catch (err: any) {
      return c.json({ success: false, error: { code: 'INSERT_FAILED', message: err.message } }, 500);
    }
  }

  public static async updateStatus(c: Context) {
    const orgId = c.get('orgId') || c.get('user')?.orgId;
    const id = c.req.param('id') || '';
    const body = await c.req.json();

    try {
      const res = await db.query(
        `UPDATE desk_tickets
         SET status = COALESCE($3, status),
             assigned_to = COALESCE($4, assigned_to),
             updated_at = CURRENT_TIMESTAMP
         WHERE org_id = $1 AND id = $2
         RETURNING *`,
        [orgId, id, body.status || null, body.assignedTo || null]
      );

      if (res.rows.length === 0) {
        return c.json({ success: false, error: { code: 'NOT_FOUND', message: 'Ticket not found' } }, 404);
      }

      return c.json({ success: true, data: res.rows[0] });
    } catch (err: any) {
      return c.json({ success: false, error: { code: 'UPDATE_FAILED', message: err.message } }, 500);
    }
  }

  public static async deleteTicket(c: Context) {
    const orgId = c.get('orgId') || c.get('user')?.orgId;
    const id = c.req.param('id') || '';

    try {
      const res = await db.query(
        'DELETE FROM desk_tickets WHERE org_id = $1 AND id = $2 RETURNING id',
        [orgId, id]
      );
      if (res.rows.length === 0) {
        return c.json({ success: false, error: { code: 'NOT_FOUND', message: 'Ticket not found' } }, 404);
      }
      return c.json({ success: true, message: 'Ticket deleted successfully' });
    } catch (err: any) {
      return c.json({ success: false, error: { code: 'DELETE_FAILED', message: err.message } }, 500);
    }
  }
}

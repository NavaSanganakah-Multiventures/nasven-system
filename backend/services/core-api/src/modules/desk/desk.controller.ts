/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Desk Controller - Multi-Tenant Support & SLA Escalation Engine
 * Sovereign Cross-Module Mesh (Rule 09) & Rule 12 compliant (<250 lines)
 */

import { Context } from 'hono';
import { db } from '../../core/db/pool';
import { calculateTicketSla } from './desk.sla';
import { EventBus } from '../../core/events/event.bus';

export class DeskController {
  public static async listTickets(c: Context) {
    const orgId = c.get('orgId') || c.get('user')?.orgId;
    const status = c.req.query('status');
    const priority = c.req.query('priority');
    const slaFilter = c.req.query('sla');
    const contactId = c.req.query('contactId');
    const limit = Math.min(Number(c.req.query('limit') || 50), 100);
    const offset = Math.max(Number(c.req.query('offset') || 0), 0);

    try {
      const conditions: string[] = ['t.org_id = $1'];
      const params: any[] = [orgId];

      if (status && status !== 'ALL') {
        params.push(status);
        conditions.push(`t.status = $${params.length}`);
      }
      if (priority && priority !== 'ALL') {
        params.push(priority);
        conditions.push(`t.priority = $${params.length}`);
      }
      if (contactId) {
        params.push(contactId);
        conditions.push(`t.contact_id = $${params.length}`);
      }

      params.push(limit, offset);

      const query = `
        SELECT 
          t.id, t.org_id, t.creator_id, t.assigned_to, t.contact_id, t.subject, t.description,
          t.priority, t.status, t.sla_due_at, t.is_escalated, t.resolved_at,
          t.created_at, t.updated_at,
          u_creator.full_name AS creator_name, u_creator.email AS creator_email,
          u_assigned.full_name AS assigned_name, u_assigned.email AS assigned_email,
          TRIM(CONCAT(c.first_name, ' ', COALESCE(c.last_name, ''))) AS contact_name,
          c.email AS contact_email, c.phone AS contact_phone
        FROM desk_tickets t
        LEFT JOIN users u_creator ON t.creator_id = u_creator.id
        LEFT JOIN users u_assigned ON t.assigned_to = u_assigned.id
        LEFT JOIN crm_contacts c ON t.contact_id = c.id
        WHERE ${conditions.join(' AND ')}
        ORDER BY t.created_at DESC
        LIMIT $${params.length - 1} OFFSET $${params.length}
      `;

      const res = await db.query(query, params);
      const countRes = await db.query(
        `SELECT COUNT(*) FROM desk_tickets t WHERE ${conditions.join(' AND ')}`,
        params.slice(0, params.length - 2)
      );

      let tickets = res.rows.map((ticket: any) => ({
        ...ticket,
        sla: calculateTicketSla(ticket),
      }));

      if (slaFilter === 'breached') {
        tickets = tickets.filter((t: any) => t.sla.isBreached);
      } else if (slaFilter === 'active') {
        tickets = tickets.filter((t: any) => !t.sla.isBreached && t.status !== 'RESOLVED' && t.status !== 'CLOSED');
      }

      return c.json({
        success: true,
        data: { total: Number(countRes.rows[0]?.count || 0), limit, offset, tickets },
      });
    } catch (err: any) {
      return c.json({ success: false, error: { code: 'QUERY_FAILED', message: err.message } }, 500);
    }
  }

  public static async getTicket(c: Context) {
    const orgId = c.get('orgId') || c.get('user')?.orgId;
    const id = c.req.param('id') || '';

    try {
      const res = await db.query(
        `SELECT 
           t.*, 
           u_creator.full_name AS creator_name, u_creator.email AS creator_email,
           u_assigned.full_name AS assigned_name, u_assigned.email AS assigned_email,
           TRIM(CONCAT(c.first_name, ' ', COALESCE(c.last_name, ''))) AS contact_name,
           c.email AS contact_email, c.phone AS contact_phone
         FROM desk_tickets t
         LEFT JOIN users u_creator ON t.creator_id = u_creator.id
         LEFT JOIN users u_assigned ON t.assigned_to = u_assigned.id
         LEFT JOIN crm_contacts c ON t.contact_id = c.id
         WHERE t.org_id = $1 AND t.id = $2`,
        [orgId, id]
      );

      if (res.rows.length === 0) {
        return c.json({ success: false, error: { code: 'NOT_FOUND', message: 'Ticket not found' } }, 404);
      }

      return c.json({ success: true, data: { ...res.rows[0], sla: calculateTicketSla(res.rows[0]) } });
    } catch (err: any) {
      return c.json({ success: false, error: { code: 'QUERY_FAILED', message: err.message } }, 500);
    }
  }

  public static async createTicket(c: Context) {
    const orgId = c.get('orgId') || c.get('user')?.orgId;
    const creatorId = c.get('user')?.userId;
    const body = await c.req.json();

    if (!body.subject || !body.subject.trim()) {
      return c.json({ success: false, error: { code: 'INVALID_INPUT', message: 'subject is required' } }, 400);
    }

    let contactId = body.contactId || body.contact_id || null;
    if (!contactId && creatorId) {
      const contactLookup = await db.query(
        `SELECT c.id FROM crm_contacts c
         JOIN users u ON LOWER(c.email) = LOWER(u.email) OR c.phone = u.phone
         WHERE c.org_id = $1 AND u.id = $2 LIMIT 1`,
        [orgId, creatorId]
      );
      if (contactLookup.rows.length > 0) contactId = contactLookup.rows[0].id;
    }

    const priority = (body.priority || 'MEDIUM').toUpperCase();
    const slaHours = priority === 'URGENT' ? 2 : priority === 'HIGH' ? 8 : priority === 'MEDIUM' ? 24 : 48;
    const slaDueAt = new Date(Date.now() + slaHours * 3600 * 1000).toISOString();

    try {
      const res = await db.query(
        `INSERT INTO desk_tickets (
           org_id, creator_id, contact_id, subject, description, priority, status, sla_due_at
         ) VALUES ($1, $2, $3, $4, $5, $6, 'OPEN', $7)
         RETURNING *`,
        [orgId, creatorId, contactId, body.subject.trim(), body.description || null, priority, slaDueAt]
      );

      const ticket = { ...res.rows[0], sla: calculateTicketSla(res.rows[0]) };

      // Domain Event for AI Staff Triage & Automation (Rule 14)
      void EventBus.enqueue({
        orgId,
        eventType: 'ticket.created',
        entityType: 'desk_ticket',
        entityId: ticket.id,
        payload: { subject: ticket.subject, priority: ticket.priority, contactId },
      });

      return c.json({ success: true, data: ticket }, 201);
    } catch (err: any) {
      return c.json({ success: false, error: { code: 'INSERT_FAILED', message: err.message } }, 500);
    }
  }

  public static async updateStatus(c: Context) {
    const orgId = c.get('orgId') || c.get('user')?.orgId;
    const id = c.req.param('id') || '';
    const body = await c.req.json();
    const isResolving = body.status === 'RESOLVED' || body.status === 'CLOSED';

    try {
      const res = await db.query(
        `UPDATE desk_tickets
         SET status = COALESCE($3, status),
             assigned_to = CASE WHEN $4::uuid IS NOT NULL THEN $4::uuid ELSE assigned_to END,
             resolved_at = CASE WHEN $5::boolean THEN CURRENT_TIMESTAMP ELSE resolved_at END,
             updated_at = CURRENT_TIMESTAMP
         WHERE org_id = $1 AND id = $2
         RETURNING *`,
        [orgId, id, body.status || null, body.assignedTo || null, isResolving]
      );

      if (res.rows.length === 0) {
        return c.json({ success: false, error: { code: 'NOT_FOUND', message: 'Ticket not found' } }, 404);
      }

      return c.json({ success: true, data: { ...res.rows[0], sla: calculateTicketSla(res.rows[0]) } });
    } catch (err: any) {
      return c.json({ success: false, error: { code: 'UPDATE_FAILED', message: err.message } }, 500);
    }
  }

  public static async escalateTicket(c: Context) {
    const orgId = c.get('orgId') || c.get('user')?.orgId;
    const id = c.req.param('id') || '';

    try {
      const res = await db.query(
        `UPDATE desk_tickets
         SET is_escalated = TRUE,
             priority = CASE 
               WHEN priority = 'LOW' THEN 'MEDIUM'
               WHEN priority = 'MEDIUM' THEN 'HIGH'
               ELSE 'URGENT'
             END,
             updated_at = CURRENT_TIMESTAMP
         WHERE org_id = $1 AND id = $2
         RETURNING *`,
        [orgId, id]
      );

      if (res.rows.length === 0) {
        return c.json({ success: false, error: { code: 'NOT_FOUND', message: 'Ticket not found' } }, 404);
      }

      return c.json({
        success: true,
        message: 'Ticket successfully escalated',
        data: { ...res.rows[0], sla: calculateTicketSla(res.rows[0]) },
      });
    } catch (err: any) {
      return c.json({ success: false, error: { code: 'ESCALATION_FAILED', message: err.message } }, 500);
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

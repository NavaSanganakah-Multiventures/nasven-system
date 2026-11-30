/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Desk Controller - Multi-Tenant Support & SLA Escalation Engine
 * Sovereign Cross-Module Mesh (Rule 09) & Rule 12 compliant (<250 lines)
 */

import { Context } from 'hono';
import { db } from '../../core/db/pool';
import { calculateTicketSla } from './desk.sla';
import { EventBus } from '../../core/events/event.bus';
import { asContactId, resolveContactIdForUser } from '../../core/mesh/contact-resolver';
import {
  buildTicketListQuery,
  TICKET_DETAIL_COLUMNS,
  TICKET_JOINS,
} from './desk.tickets.query';

export class DeskController {
  public static async listTickets(c: Context) {
    const orgId = c.get('orgId') || c.get('user')?.orgId;
    const status = c.req.query('status');
    const priority = c.req.query('priority');
    const slaFilter = c.req.query('sla');
    const rawContactId = c.req.query('contactId');
    const contactId = asContactId(rawContactId);
    if (rawContactId && !contactId) {
      return c.json({ success: false, error: { code: 'INVALID_INPUT', message: 'contactId must be a UUID' } }, 400);
    }
    const limit = Math.min(Number(c.req.query('limit') || 50), 100);
    const offset = Math.max(Number(c.req.query('offset') || 0), 0);

    try {
      const query = buildTicketListQuery({ orgId, status, priority, contactId, limit, offset });
      const [res, countRes] = await Promise.all([
        db.query(query.text, query.params),
        db.query(query.countText, query.countParams),
      ]);

      let tickets = res.rows.map((ticket: any) => ({ ...ticket, sla: calculateTicketSla(ticket) }));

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
        `SELECT ${TICKET_DETAIL_COLUMNS} ${TICKET_JOINS} WHERE t.org_id = $1 AND t.id = $2`,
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
    const body = (await c.req.json().catch(() => ({}))) as {
      subject?: string;
      description?: string;
      priority?: string;
      contactId?: string;
      contact_id?: string;
      assignedTo?: string;
    };

    if (!body.subject || !body.subject.trim()) {
      return c.json({ success: false, error: { code: 'INVALID_INPUT', message: 'subject is required' } }, 400);
    }

    // A non-UUID value would hit a UUID column and surface as a 22P02 500.
    const rawContactId = body.contactId ?? body.contact_id ?? null;
    const contactId = asContactId(rawContactId);
    if (rawContactId && !contactId) {
      return c.json({ success: false, error: { code: 'INVALID_INPUT', message: 'contactId must be a UUID' } }, 400);
    }

    const priority = (body.priority || 'MEDIUM').toUpperCase();
    const slaHours = priority === 'URGENT' ? 2 : priority === 'HIGH' ? 8 : priority === 'MEDIUM' ? 24 : 48;
    const slaDueAt = new Date(Date.now() + slaHours * 3600 * 1000).toISOString();

    try {
      // Mesh link: explicit contact, else the contact behind the ticket creator.
      // Indexed, deterministic and inside the try so a lookup failure is a 500,
      // not an unhandled rejection.
      const linkedContactId = contactId || (await resolveContactIdForUser(orgId, creatorId));

      const res = await db.query(
        `INSERT INTO desk_tickets (
           org_id, creator_id, contact_id, subject, description, priority, status, sla_due_at
         ) VALUES ($1, $2, $3, $4, $5, $6, 'OPEN', $7)
         RETURNING *`,
        [orgId, creatorId, linkedContactId, body.subject.trim(), body.description || null, priority, slaDueAt]
      );

      const ticket = { ...res.rows[0], sla: calculateTicketSla(res.rows[0]) };

      // Domain Event for AI Staff Triage & Automation (Rule 14)
      void EventBus.enqueue({
        orgId,
        eventType: 'ticket.created',
        entityType: 'desk_ticket',
        entityId: ticket.id,
        payload: { subject: ticket.subject, priority: ticket.priority, contactId: linkedContactId },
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

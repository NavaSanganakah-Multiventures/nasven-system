/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Desk Module Controller
 * Support Tickets, SLA Monitoring, and Assignment Dispatch.
 */

import { Context } from 'hono';

const deskTicketsStore = new Map<string, any[]>();

export class DeskController {
  public static async listTickets(c: Context) {
    const orgId = c.get('orgId') || c.get('user')?.orgId || 'default_org';
    const tickets = deskTicketsStore.get(orgId) || [];

    return c.json({ success: true, data: { tickets, total: tickets.length } });
  }

  public static async createTicket(c: Context) {
    try {
      const user = c.get('user');
      const orgId = c.get('orgId') || user?.orgId || 'default_org';
      const body = await c.req.json();

      if (!body.subject) {
        return c.json(
          { success: false, error: { code: 'VALIDATION_FAILED', message: 'subject is required' } },
          400
        );
      }

      const newTicket = {
        id: `tkt_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
        orgId,
        creatorId: user?.userId || 'usr_anonymous',
        subject: body.subject,
        priority: body.priority || 'MEDIUM', // LOW, MEDIUM, HIGH, URGENT
        status: 'OPEN',
        assignedTo: body.assignedTo || null,
        description: body.description || '',
        createdAt: new Date().toISOString(),
      };

      const existing = deskTicketsStore.get(orgId) || [];
      existing.unshift(newTicket);
      deskTicketsStore.set(orgId, existing);

      return c.json({ success: true, data: newTicket }, 201);
    } catch (err: any) {
      return c.json(
        { success: false, error: { code: 'CREATE_FAILED', message: err.message } },
        400
      );
    }
  }

  public static async updateStatus(c: Context) {
    const orgId = c.get('orgId') || c.get('user')?.orgId || 'default_org';
    const id = c.req.param('id') || '';
    const body = await c.req.json();

    const tickets = deskTicketsStore.get(orgId) || [];
    const index = tickets.findIndex((t) => t.id === id);

    if (index === -1) {
      return c.json(
        { success: false, error: { code: 'NOT_FOUND', message: 'Ticket not found' } },
        404
      );
    }

    tickets[index] = {
      ...tickets[index],
      status: body.status || tickets[index].status,
      assignedTo: body.assignedTo !== undefined ? body.assignedTo : tickets[index].assignedTo,
      updatedAt: new Date().toISOString(),
    };

    return c.json({ success: true, data: tickets[index] });
  }
}

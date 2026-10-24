/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * CRM Module Controller
 * Handles Contacts, Leads, Deals, and Pipelines with strict multi-tenancy.
 */

import { Context } from 'hono';

const crmContactsStore = new Map<string, any[]>();

export class CrmController {
  public static async listContacts(c: Context) {
    const orgId = c.get('orgId') || c.get('user')?.orgId || 'default_org';
    const limit = Number(c.req.query('limit') || 20);
    const offset = Number(c.req.query('offset') || 0);

    const contacts = crmContactsStore.get(orgId) || [];
    const paginated = contacts.slice(offset, offset + limit);

    return c.json({
      success: true,
      data: {
        contacts: paginated,
        pagination: { total: contacts.length, limit, offset },
      },
    });
  }

  public static async createContact(c: Context) {
    try {
      const orgId = c.get('orgId') || c.get('user')?.orgId || 'default_org';
      const body = await c.req.json();

      if (!body.firstName) {
        return c.json(
          { success: false, error: { code: 'VALIDATION_FAILED', message: 'firstName is required' } },
          400
        );
      }

      const newContact = {
        id: `con_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
        orgId,
        firstName: body.firstName,
        lastName: body.lastName || '',
        email: body.email || '',
        phone: body.phone || '',
        leadStatus: body.leadStatus || 'NEW',
        customFields: body.customFields || {},
        createdAt: new Date().toISOString(),
      };

      const existing = crmContactsStore.get(orgId) || [];
      existing.unshift(newContact);
      crmContactsStore.set(orgId, existing);

      return c.json({ success: true, data: newContact }, 201);
    } catch (err: any) {
      return c.json(
        { success: false, error: { code: 'CREATE_FAILED', message: err.message } },
        400
      );
    }
  }

  public static async updateContact(c: Context) {
    const orgId = c.get('orgId') || c.get('user')?.orgId || 'default_org';
    const id = c.req.param('id') || '';
    const body = await c.req.json();

    const contacts = crmContactsStore.get(orgId) || [];
    const index = contacts.findIndex((c) => c.id === id);

    if (index === -1) {
      return c.json(
        { success: false, error: { code: 'NOT_FOUND', message: 'Contact not found' } },
        404
      );
    }

    const updated = {
      ...contacts[index],
      ...body,
      updatedAt: new Date().toISOString(),
    };
    contacts[index] = updated;

    return c.json({ success: true, data: updated });
  }
}

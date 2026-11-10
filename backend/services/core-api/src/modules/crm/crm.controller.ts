/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * CRM Controller - Live PostgreSQL 17 Direct Queries
 * Multi-Tenant Isolated Contacts & Pipeline Engine
 */

import { Context } from 'hono';
import { db } from '../../core/db/pool';
import { WebhooksService } from '../integrations/webhooks.service';
import { publicErrorMessage } from '../../core/http/error-response';

export class CrmController {
  public static async listContacts(c: Context) {
    const orgId = c.get('orgId') || c.get('user')?.orgId;
    const limit = Number(c.req.query('limit') || 20);
    const offset = Number(c.req.query('offset') || 0);

    try {
      const res = await db.query(
        `SELECT * FROM crm_contacts
         WHERE org_id = $1
         ORDER BY created_at DESC
         LIMIT $2 OFFSET $3`,
        [orgId, limit, offset]
      );

      const countRes = await db.query(
        'SELECT count(*) FROM crm_contacts WHERE org_id = $1',
        [orgId]
      );

      return c.json({
        success: true,
        data: {
          total: Number(countRes.rows[0]?.count || 0),
          limit,
          offset,
          contacts: res.rows,
        },
      });
    } catch (err: any) {
      return c.json({ success: false, error: { code: 'QUERY_FAILED', message: publicErrorMessage(err) } }, 500);
    }
  }

  public static async getContact(c: Context) {
    const orgId = c.get('orgId') || c.get('user')?.orgId;
    const id = c.req.param('id') || '';

    try {
      const res = await db.query(
        'SELECT * FROM crm_contacts WHERE org_id = $1 AND id = $2',
        [orgId, id]
      );
      if (res.rows.length === 0) {
        return c.json({ success: false, error: { code: 'NOT_FOUND', message: 'Contact not found' } }, 404);
      }
      return c.json({ success: true, data: res.rows[0] });
    } catch (err: any) {
      return c.json({ success: false, error: { code: 'QUERY_FAILED', message: publicErrorMessage(err) } }, 500);
    }
  }

  public static async createContact(c: Context) {
    const orgId = c.get('orgId') || c.get('user')?.orgId;
    const body = await c.req.json();

    if (!body.firstName) {
      return c.json(
        { success: false, error: { code: 'INVALID_INPUT', message: 'firstName is required' } },
        400
      );
    }

    try {
      const res = await db.query(
        `INSERT INTO crm_contacts (org_id, first_name, last_name, email, phone, lead_status, custom_fields)
         VALUES ($1, $2, $3, $4, $5, $6, $7)
         RETURNING *`,
        [
          orgId,
          body.firstName,
          body.lastName || null,
          body.email || null,
          body.phone || null,
          body.leadStatus || 'NEW',
          JSON.stringify(body.customFields || {}),
        ]
      );
      const contact = res.rows[0];
      WebhooksService.dispatchWebhookEvent(orgId, 'contact.created', contact).catch(() => {});
      return c.json({ success: true, data: contact }, 201);
    } catch (err: any) {
      return c.json({ success: false, error: { code: 'INSERT_FAILED', message: publicErrorMessage(err) } }, 500);
    }
  }

  public static async updateContact(c: Context) {
    const orgId = c.get('orgId') || c.get('user')?.orgId;
    const id = c.req.param('id') || '';
    const body = await c.req.json();

    try {
      const res = await db.query(
        `UPDATE crm_contacts
         SET first_name = COALESCE($3, first_name),
             last_name = COALESCE($4, last_name),
             email = COALESCE($5, email),
             phone = COALESCE($6, phone),
             lead_status = COALESCE($7, lead_status),
             custom_fields = COALESCE($8, custom_fields),
             updated_at = CURRENT_TIMESTAMP
         WHERE org_id = $1 AND id = $2
         RETURNING *`,
        [
          orgId,
          id,
          body.firstName || null,
          body.lastName || null,
          body.email || null,
          body.phone || null,
          body.leadStatus || null,
          body.customFields ? JSON.stringify(body.customFields) : null,
        ]
      );

      if (res.rows.length === 0) {
        return c.json({ success: false, error: { code: 'NOT_FOUND', message: 'Contact not found' } }, 404);
      }

      return c.json({ success: true, data: res.rows[0] });
    } catch (err: any) {
      return c.json({ success: false, error: { code: 'UPDATE_FAILED', message: publicErrorMessage(err) } }, 500);
    }
  }

  public static async deleteContact(c: Context) {
    const orgId = c.get('orgId') || c.get('user')?.orgId;
    const id = c.req.param('id') || '';

    try {
      const res = await db.query(
        'DELETE FROM crm_contacts WHERE org_id = $1 AND id = $2 RETURNING id',
        [orgId, id]
      );
      if (res.rows.length === 0) {
        return c.json({ success: false, error: { code: 'NOT_FOUND', message: 'Contact not found' } }, 404);
      }
      return c.json({ success: true, message: 'Contact deleted successfully' });
    } catch (err: any) {
      return c.json({ success: false, error: { code: 'DELETE_FAILED', message: publicErrorMessage(err) } }, 500);
    }
  }

  public static async bulkImportContacts(c: Context) {
    const orgId = c.get('orgId') || c.get('user')?.orgId;
    const body = await c.req.json();
    const rawList = Array.isArray(body?.contacts) ? body.contacts : [];

    if (rawList.length === 0) {
      return c.json({ success: false, error: { code: 'INVALID_INPUT', message: 'contacts array cannot be empty' } }, 400);
    }
    if (rawList.length > 500) {
      return c.json({ success: false, error: { code: 'LIMIT_EXCEEDED', message: 'Maximum 500 contacts per bulk import batch' } }, 400);
    }

    try {
      const inserted: any[] = [];
      for (const item of rawList) {
        if (!item.firstName && !item.name) continue;
        const firstName = item.firstName || (item.name ? item.name.split(' ')[0] : 'Lead');
        const lastName = item.lastName || (item.name && item.name.split(' ').length > 1 ? item.name.split(' ').slice(1).join(' ') : null);
        const res = await db.query(
          `INSERT INTO crm_contacts (org_id, first_name, last_name, email, phone, lead_status, custom_fields)
           VALUES ($1, $2, $3, $4, $5, $6, $7)
           RETURNING id, first_name, last_name, email, phone, lead_status, custom_fields, created_at`,
          [
            orgId,
            firstName,
            lastName,
            item.email || null,
            item.phone || null,
            item.leadStatus || 'NEW',
            JSON.stringify(item.customFields || {}),
          ]
        );
        inserted.push(res.rows[0]);
      }

      return c.json({
        success: true,
        data: {
          importedCount: inserted.length,
          contacts: inserted,
        },
      }, 201);
    } catch (err: any) {
      return c.json({ success: false, error: { code: 'BULK_IMPORT_FAILED', message: publicErrorMessage(err) } }, 500);
    }
  }
}

/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Marketing Campaigns & Lead Ingestion Forms Controller
 */

import { Context } from 'hono';
import { db } from '../../core/db/pool';
import { publicErrorMessage } from '../../core/http/error-response';

export class MarketingController {
  public static async listForms(c: Context) {
    const orgId = c.get('orgId') || c.get('user')?.orgId;

    try {
      const res = await db.query(
        'SELECT * FROM marketing_forms WHERE org_id = $1 ORDER BY created_at DESC',
        [orgId]
      );
      return c.json({ success: true, data: res.rows });
    } catch (err: any) {
      return c.json({ success: false, error: { code: 'FETCH_FAILED', message: publicErrorMessage(err) } }, 500);
    }
  }

  public static async createForm(c: Context) {
    const orgId = c.get('orgId') || c.get('user')?.orgId;
    const body = await c.req.json();

    if (!body.title) {
      return c.json({ success: false, error: { code: 'INVALID_INPUT', message: 'title is required' } }, 400);
    }

    try {
      const res = await db.query(
        `INSERT INTO marketing_forms (org_id, title, form_fields, is_active)
         VALUES ($1, $2, $3, $4) RETURNING *`,
        [orgId, body.title, JSON.stringify(body.formFields || []), body.isActive ?? true]
      );
      return c.json({ success: true, data: res.rows[0] }, 201);
    } catch (err: any) {
      return c.json({ success: false, error: { code: 'CREATE_FORM_FAILED', message: publicErrorMessage(err) } }, 500);
    }
  }

  // Public endpoint for embeddable forms on landing pages
  public static async submitForm(c: Context) {
    const formId = c.req.param('id');
    const body = await c.req.json();
    const clientIp = c.req.header('x-forwarded-for') || c.req.header('cf-connecting-ip') || '127.0.0.1';

    try {
      const formRes = await db.query(
        'SELECT org_id, is_active FROM marketing_forms WHERE id = $1',
        [formId]
      );

      if (formRes.rowCount === 0) {
        return c.json({ success: false, error: { code: 'FORM_NOT_FOUND', message: 'Form not found' } }, 404);
      }

      const orgId = formRes.rows[0].org_id;

      const subRes = await db.query(
        `INSERT INTO marketing_submissions (org_id, form_id, form_data, ip_address)
         VALUES ($1, $2, $3, $4) RETURNING *`,
        [orgId, formId, JSON.stringify(body), clientIp]
      );

      // Auto-ingest into crm_contacts if email/name are present
      if (body.email) {
        await db.query(
          `INSERT INTO crm_contacts (org_id, first_name, last_name, email, phone, lead_status, custom_fields)
           VALUES ($1, $2, $3, $4, $5, 'NEW', $6)
           ON CONFLICT DO NOTHING`,
          [
            orgId,
            body.firstName || body.fullName || 'Lead',
            body.lastName || '',
            body.email,
            body.phone || null,
            JSON.stringify({ sourceFormId: formId }),
          ]
        );
      }

      return c.json({ success: true, message: 'Form submitted successfully', data: subRes.rows[0] }, 201);
    } catch (err: any) {
      return c.json({ success: false, error: { code: 'SUBMIT_FAILED', message: publicErrorMessage(err) } }, 500);
    }
  }

  public static async listSubmissions(c: Context) {
    const orgId = c.get('orgId') || c.get('user')?.orgId;
    const formId = c.req.param('id');

    try {
      const res = await db.query(
        'SELECT * FROM marketing_submissions WHERE org_id = $1 AND form_id = $2 ORDER BY created_at DESC',
        [orgId, formId]
      );
      return c.json({ success: true, data: res.rows });
    } catch (err: any) {
      return c.json({ success: false, error: { code: 'FETCH_FAILED', message: publicErrorMessage(err) } }, 500);
    }
  }

  public static async recordConsent(c: Context) {
    const orgId = c.get('orgId') || c.get('user')?.orgId;
    const body = await c.req.json();

    if (!body.email && !body.phone) {
      return c.json({ success: false, error: { code: 'INVALID_INPUT', message: 'email or phone required' } }, 400);
    }

    return c.json({
      success: true,
      data: {
        consentId: `cst_${Date.now()}`,
        status: body.optIn ? 'OPTED_IN' : 'OPTED_OUT',
        timestamp: new Date().toISOString(),
        orgId,
      },
    });
  }
}

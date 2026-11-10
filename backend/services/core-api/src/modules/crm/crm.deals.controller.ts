/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * CRM Deals Controller - Direct Local PostgreSQL Engine
 * High-Performance Multi-Tenant Sales Pipeline & Velocity Tracking
 */

import { Context } from 'hono';
import { db } from '../../core/db/pool';
import { publicErrorMessage } from '../../core/http/error-response';

export class CrmDealsController {
  public static async listDeals(c: Context) {
    const orgId = c.get('orgId') || c.get('user')?.orgId;
    const stage = c.req.query('stage');
    const contactId = c.req.query('contactId');
    const limit = Math.min(Number(c.req.query('limit') || 50), 100);
    const offset = Math.max(Number(c.req.query('offset') || 0), 0);

    try {
      const conditions: string[] = ['d.org_id = $1'];
      const params: any[] = [orgId];

      if (stage && stage !== 'ALL') {
        params.push(stage);
        conditions.push(`d.pipeline_stage = $${params.length}`);
      }

      if (contactId) {
        params.push(contactId);
        conditions.push(`d.contact_id = $${params.length}`);
      }

      params.push(limit, offset);

      const query = `
        SELECT 
          d.id, d.org_id, d.title, d.contact_id, d.pipeline_stage, 
          d.amount, d.currency, d.probability, d.expected_close_date, 
          d.notes, d.custom_fields, d.created_at, d.updated_at,
          c.first_name AS contact_first_name,
          c.last_name AS contact_last_name,
          c.email AS contact_email,
          c.phone AS contact_phone
        FROM crm_deals d
        LEFT JOIN crm_contacts c ON d.contact_id = c.id
        WHERE ${conditions.join(' AND ')}
        ORDER BY d.created_at DESC
        LIMIT $${params.length - 1} OFFSET $${params.length}
      `;

      const res = await db.query(query, params);
      const countRes = await db.query(
        `SELECT COUNT(*) FROM crm_deals d WHERE ${conditions.slice(0, conditions.length).join(' AND ')}`,
        params.slice(0, params.length - 2)
      );

      return c.json({
        success: true,
        data: {
          total: Number(countRes.rows[0]?.count || 0),
          limit,
          offset,
          deals: res.rows,
        },
      });
    } catch (err: any) {
      return c.json({ success: false, error: { code: 'QUERY_FAILED', message: publicErrorMessage(err) } }, 500);
    }
  }

  public static async getDeal(c: Context) {
    const orgId = c.get('orgId') || c.get('user')?.orgId;
    const id = c.req.param('id');

    try {
      const res = await db.query(
        `SELECT d.*, c.first_name, c.last_name, c.email, c.phone
         FROM crm_deals d
         LEFT JOIN crm_contacts c ON d.contact_id = c.id
         WHERE d.org_id = $1 AND d.id = $2`,
        [orgId, id]
      );

      if (res.rows.length === 0) {
        return c.json({ success: false, error: { code: 'NOT_FOUND', message: 'Deal not found' } }, 404);
      }

      return c.json({ success: true, data: res.rows[0] });
    } catch (err: any) {
      return c.json({ success: false, error: { code: 'QUERY_FAILED', message: publicErrorMessage(err) } }, 500);
    }
  }

  public static async createDeal(c: Context) {
    const orgId = c.get('orgId') || c.get('user')?.orgId;
    const body = await c.req.json();

    if (!body.title || !body.title.trim()) {
      return c.json({ success: false, error: { code: 'INVALID_INPUT', message: 'title is required' } }, 400);
    }

    try {
      const res = await db.query(
        `INSERT INTO crm_deals (
           org_id, title, contact_id, pipeline_stage, amount, 
           currency, probability, expected_close_date, notes, custom_fields
         ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
         RETURNING *`,
        [
          orgId,
          body.title.trim(),
          body.contactId || null,
          body.pipelineStage || 'QUALIFICATION',
          body.amount !== undefined ? Number(body.amount) : 0,
          body.currency || 'INR',
          body.probability !== undefined ? Number(body.probability) : 20,
          body.expectedCloseDate || null,
          body.notes || null,
          JSON.stringify(body.customFields || {}),
        ]
      );

      return c.json({ success: true, data: res.rows[0] }, 201);
    } catch (err: any) {
      return c.json({ success: false, error: { code: 'INSERT_FAILED', message: publicErrorMessage(err) } }, 500);
    }
  }

  public static async updateDeal(c: Context) {
    const orgId = c.get('orgId') || c.get('user')?.orgId;
    const id = c.req.param('id');
    const body = await c.req.json();

    try {
      const res = await db.query(
        `UPDATE crm_deals
         SET title = COALESCE($3, title),
             contact_id = CASE WHEN $4::uuid IS NOT NULL THEN $4::uuid ELSE contact_id END,
             pipeline_stage = COALESCE($5, pipeline_stage),
             amount = CASE WHEN $6::numeric IS NOT NULL THEN $6::numeric ELSE amount END,
             probability = CASE WHEN $7::int IS NOT NULL THEN $7::int ELSE probability END,
             expected_close_date = CASE WHEN $8::date IS NOT NULL THEN $8::date ELSE expected_close_date END,
             notes = COALESCE($9, notes),
             custom_fields = CASE WHEN $10::jsonb IS NOT NULL THEN $10::jsonb ELSE custom_fields END,
             updated_at = CURRENT_TIMESTAMP
         WHERE org_id = $1 AND id = $2
         RETURNING *`,
        [
          orgId,
          id,
          body.title || null,
          body.contactId || null,
          body.pipelineStage || null,
          body.amount !== undefined ? Number(body.amount) : null,
          body.probability !== undefined ? Number(body.probability) : null,
          body.expectedCloseDate || null,
          body.notes !== undefined ? body.notes : null,
          body.customFields ? JSON.stringify(body.customFields) : null,
        ]
      );

      if (res.rows.length === 0) {
        return c.json({ success: false, error: { code: 'NOT_FOUND', message: 'Deal not found' } }, 404);
      }

      return c.json({ success: true, data: res.rows[0] });
    } catch (err: any) {
      return c.json({ success: false, error: { code: 'UPDATE_FAILED', message: publicErrorMessage(err) } }, 500);
    }
  }

  public static async deleteDeal(c: Context) {
    const orgId = c.get('orgId') || c.get('user')?.orgId;
    const id = c.req.param('id');

    try {
      const res = await db.query(
        'DELETE FROM crm_deals WHERE org_id = $1 AND id = $2 RETURNING id',
        [orgId, id]
      );

      if (res.rows.length === 0) {
        return c.json({ success: false, error: { code: 'NOT_FOUND', message: 'Deal not found' } }, 404);
      }

      return c.json({ success: true, message: 'Deal deleted successfully' });
    } catch (err: any) {
      return c.json({ success: false, error: { code: 'DELETE_FAILED', message: publicErrorMessage(err) } }, 500);
    }
  }
}

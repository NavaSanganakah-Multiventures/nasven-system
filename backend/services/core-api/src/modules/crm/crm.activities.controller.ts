/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * CRM Activities Controller - Interaction Timeline & Audit Logs
 * Rule 12 compliant: Sub-250 lines modular controller.
 */

import { Context } from 'hono';
import { db } from '../../core/db/pool';

export class CrmActivitiesController {
  public static async listActivities(c: Context) {
    const orgId = c.get('orgId') || c.get('user')?.orgId;
    const contactId = c.req.param('id');
    const limit = Math.min(Number(c.req.query('limit') || 50), 100);
    const offset = Math.max(Number(c.req.query('offset') || 0), 0);

    try {
      const res = await db.query(
        `SELECT a.*, u.name AS user_name, u.email AS user_email
         FROM crm_activities a
         LEFT JOIN users u ON a.user_id = u.id
         WHERE a.org_id = $1 AND a.contact_id = $2
         ORDER BY a.created_at DESC
         LIMIT $3 OFFSET $4`,
        [orgId, contactId, limit, offset]
      );

      const countRes = await db.query(
        `SELECT COUNT(*) FROM crm_activities WHERE org_id = $1 AND contact_id = $2`,
        [orgId, contactId]
      );

      return c.json({
        success: true,
        data: {
          total: Number(countRes.rows[0]?.count || 0),
          limit,
          offset,
          activities: res.rows,
        },
      });
    } catch (err: any) {
      return c.json({ success: false, error: { code: 'QUERY_FAILED', message: err.message } }, 500);
    }
  }

  public static async createActivity(c: Context) {
    const orgId = c.get('orgId') || c.get('user')?.orgId;
    const userId = c.get('user')?.userId || c.get('user')?.id;
    const contactId = c.req.param('id');
    const body = await c.req.json();

    if (!body.title || !body.title.trim()) {
      return c.json({ success: false, error: { code: 'INVALID_INPUT', message: 'title is required' } }, 400);
    }

    try {
      const res = await db.query(
        `INSERT INTO crm_activities (org_id, contact_id, deal_id, user_id, activity_type, title, description, metadata)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
         RETURNING *`,
        [
          orgId,
          contactId,
          body.dealId || null,
          userId || null,
          body.activityType || 'NOTE',
          body.title.trim(),
          body.description || null,
          JSON.stringify(body.metadata || {}),
        ]
      );

      return c.json({ success: true, data: res.rows[0] }, 201);
    } catch (err: any) {
      return c.json({ success: false, error: { code: 'INSERT_FAILED', message: err.message } }, 500);
    }
  }
}

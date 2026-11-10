/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * CRM Deals Pipeline Controller - Direct Local PostgreSQL Engine
 * Pipeline Summary Aggregations & Fast Kanban Stage Velocity
 */

import { Context } from 'hono';
import { db } from '../../core/db/pool';
import { WebhooksService } from '../integrations/webhooks.service';
import { publicErrorMessage } from '../../core/http/error-response';

export class CrmDealsPipelineController {
  public static async getDealSummary(c: Context) {
    const orgId = c.get('orgId') || c.get('user')?.orgId;

    try {
      const res = await db.query(
        `SELECT 
           pipeline_stage, 
           COUNT(*)::int AS count, 
           COALESCE(SUM(amount), 0)::numeric AS total_amount
         FROM crm_deals
         WHERE org_id = $1
         GROUP BY pipeline_stage`,
        [orgId]
      );

      let totalDeals = 0;
      let totalValue = 0;
      let wonValue = 0;
      let wonCount = 0;

      const stageSummary: Record<string, { count: number; totalAmount: number }> = {};

      for (const row of res.rows) {
        const count = Number(row.count);
        const amount = Number(row.total_amount);
        stageSummary[row.pipeline_stage] = { count, totalAmount: amount };
        totalDeals += count;
        totalValue += amount;
        if (row.pipeline_stage === 'CLOSED_WON') {
          wonCount += count;
          wonValue += amount;
        }
      }

      const winRate = totalDeals > 0 ? Math.round((wonCount / totalDeals) * 100) : 0;

      return c.json({
        success: true,
        data: {
          stages: stageSummary,
          totalDeals,
          totalValue,
          wonValue,
          wonCount,
          winRate,
        },
      });
    } catch (err: any) {
      return c.json({ success: false, error: { code: 'QUERY_FAILED', message: publicErrorMessage(err) } }, 500);
    }
  }

  public static async updateDealStage(c: Context) {
    const orgId = c.get('orgId') || c.get('user')?.orgId;
    const id = c.req.param('id');
    const body = await c.req.json();

    if (!body.stage) {
      return c.json({ success: false, error: { code: 'INVALID_INPUT', message: 'stage is required' } }, 400);
    }

    try {
      const res = await db.query(
        `UPDATE crm_deals
         SET pipeline_stage = $3,
             updated_at = CURRENT_TIMESTAMP
         WHERE org_id = $1 AND id = $2
         RETURNING *`,
        [orgId, id, body.stage]
      );

      if (res.rows.length === 0) {
        return c.json({ success: false, error: { code: 'NOT_FOUND', message: 'Deal not found' } }, 404);
      }

      const updatedDeal = res.rows[0];
      if (body.stage === 'CLOSED_WON') {
        WebhooksService.dispatchWebhookEvent(orgId, 'deal.won', updatedDeal).catch(() => {});
      }

      return c.json({ success: true, data: updatedDeal });
    } catch (err: any) {
      return c.json({ success: false, error: { code: 'UPDATE_FAILED', message: publicErrorMessage(err) } }, 500);
    }
  }
}


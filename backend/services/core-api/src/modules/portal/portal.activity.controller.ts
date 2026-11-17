/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Client Portal — Activity Controller (P3) · Rule 12, Rule 16 §1
 *
 * Read-only. A client sees only his own organization's timeline and counts.
 */

import { Context } from 'hono';
import { PortalActivityService } from './portal.activity.service';
import { isUuid } from './portal.types';
import { resolvePortalOrgId } from './portal.auth';

export class PortalActivityController {
  /** GET /activity?limit=50 */
  public static async timeline(c: Context) {
    const orgId = resolvePortalOrgId(c);
    if (!orgId || !isUuid(orgId)) return c.json({ error: 'A valid organization is required' }, 400);
    try {
      const items = await PortalActivityService.getTimeline(orgId, Number(c.req.query('limit')));
      return c.json({ data: items });
    } catch (err: any) {
      return c.json({ error: err.message }, 500);
    }
  }

  /** GET /activity/summary */
  public static async summary(c: Context) {
    const orgId = resolvePortalOrgId(c);
    if (!orgId || !isUuid(orgId)) return c.json({ error: 'A valid organization is required' }, 400);
    try {
      return c.json({ data: await PortalActivityService.getSummary(orgId) });
    } catch (err: any) {
      return c.json({ error: err.message }, 500);
    }
  }
}

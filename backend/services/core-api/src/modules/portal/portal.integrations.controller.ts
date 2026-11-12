/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Client Portal — Integrations & Offboard Controller (Rule 16 §2.1, §4)
 *
 * REST surface for offboarding shredding and unified integrations management.
 */

import { Context } from 'hono';
import { PortalOffboardService } from './portal.offboard.service';
import { PortalIntegrationsService } from './portal.integrations.service';
import { isUuid } from './portal.types';
import { resolvePortalOrgId } from './portal.auth';

export class PortalIntegrationsController {
  /**
   * POST /api/v1/portal/clients/:id/offboard
   * Irreversible client offboarding and cryptographic shredding (Rule 16 §4).
   * Strictly human-only.
   */
  public static async offboard(c: Context) {
    const orgId = c.req.param('id');
    if (!orgId || !isUuid(orgId)) {
      return c.json({ error: 'Valid client organization ID is required' }, 400);
    }

    const body = await c.req.json().catch(() => ({}));
    const confirmation = body.confirmation;

    const user = c.get('user');
    const actor = user?.email || user?.id || 'SUPERADMIN';

    // Disallow agent callers (Rule 16 §4.2)
    const isAgent = c.req.header('x-actor-type') === 'AGENT' || body.actorType === 'AGENT';
    if (isAgent) {
      return c.json(
        { error: 'Offboarding is strictly human-only (Rule 16 §4.2)' },
        403
      );
    }

    try {
      const result = await PortalOffboardService.offboardClient(
        orgId,
        actor,
        'HUMAN',
        confirmation
      );
      return c.json({ data: result }, 200);
    } catch (err: any) {
      return c.json({ error: err.message }, 400);
    }
  }

  /**
   * GET /api/v1/portal/integrations/status?orgId=<uuid>
   * Returns aggregated status across all third-party integrations.
   */
  public static async status(c: Context) {
    const orgId = resolvePortalOrgId(c);
    if (!orgId || !isUuid(orgId)) {
      return c.json({ error: 'Valid orgId is required' }, 400);
    }

    try {
      const summary = await PortalIntegrationsService.getTenantIntegrationsStatus(orgId);
      return c.json({ data: summary });
    } catch (err: any) {
      return c.json({ error: err.message }, 500);
    }
  }

  /**
   * POST /api/v1/portal/integrations/:provider/test
   * Validates configuration payload syntax and structure for a provider.
   */
  public static async test(c: Context) {
    const provider = c.req.param('provider');
    const body = await c.req.json().catch(() => ({}));

    if (provider === 'whatsapp') {
      const payloadStr = typeof body.payload === 'string' ? body.payload : JSON.stringify(body);
      const res = PortalIntegrationsService.validateWhatsAppConfig(payloadStr);
      return c.json({ data: res }, res.valid ? 200 : 400);
    }

    if (provider === 'razorpay') {
      const res = PortalIntegrationsService.validateRazorpayConfig(body.keyId, body.keySecret);
      return c.json({ data: res }, res.valid ? 200 : 400);
    }

    return c.json({ error: `Provider test not supported for: ${provider}` }, 400);
  }
}

/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * CRM 360-Degree Profile Controller — Sovereign Cross-Module Mesh (Rule 09)
 * Rule 12 compliant: Sub-250 lines modular controller.
 */

import { Context } from 'hono';
import { CrmProfile360Service } from './crm.profile-360.service';
import { publicErrorMessage } from '../../core/http/error-response';

export class CrmProfile360Controller {
  public static async getProfile360(c: Context) {
    const orgId = c.get('orgId') || c.get('user')?.orgId;
    const contactId = c.req.param('id') || '';

    if (!contactId) {
      return c.json({ success: false, error: { code: 'BAD_REQUEST', message: 'Contact ID is required' } }, 400);
    }

    try {
      const data = await CrmProfile360Service.getProfile360(orgId, contactId);
      return c.json({ success: true, data });
    } catch (err: any) {
      if (err.message === 'Contact not found') {
        return c.json({ success: false, error: { code: 'NOT_FOUND', message: 'Contact not found' } }, 404);
      }
      return c.json({ success: false, error: { code: 'PROFILE_360_FAILED', message: publicErrorMessage(err) } }, 500);
    }
  }
}


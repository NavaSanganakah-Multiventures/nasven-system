/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Business Organization Onboarding Controller
 * 1-Click personal business workspace creation for Books, CRM & Invoicing.
 * Rule 12 compliant: Sub-250 lines modular controller.
 */

import { Context } from 'hono';
import { BusinessOrgService } from './business-org.service';
import { publicErrorMessage } from '../../core/http/error-response';

export class BusinessOrgController {
  public static async ensureBusinessOrg(c: Context) {
    try {
      const user = c.get('user');
      if (!user?.userId) {
        return c.json({ success: false, error: { code: 'UNAUTHORIZED', message: 'User context required' } }, 401);
      }

      const body = await c.req.json().catch(() => ({}));
      const result = await BusinessOrgService.ensureBusinessOrg(user.userId, body?.orgName, user.sessionId);

      const statusCode = result.isNew ? 201 : 200;
      return c.json(
        {
          success: true,
          message: result.isNew
            ? 'Personal business organization created successfully'
            : 'Switched to existing active business organization',
          data: result,
        },
        statusCode
      );
    } catch (err: any) {
      return c.json({ success: false, error: { code: 'BUSINESS_ORG_FAILED', message: publicErrorMessage(err) } }, 500);
    }
  }
}


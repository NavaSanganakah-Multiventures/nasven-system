/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Granular Multi-Tenant RBAC & Organization Isolation Middleware
 */

import { Context, Next } from 'hono';
import { AuthenticatedUser } from './auth.middleware';

/**
 * Ensures user has an active org_id and specific granular permissions.
 */
export function requirePermission(...requiredPermissions: string[]) {
  return async (c: Context, next: Next) => {
    const user: AuthenticatedUser | undefined = c.get('user');

    if (!user) {
      return c.json(
        {
          success: false,
          error: { code: 'UNAUTHORIZED', message: 'User context not found' },
        },
        401
      );
    }

    // Superadmins bypass organization restrictions
    if (user.isSuperAdmin) {
      return next();
    }

    // Header org override or payload org
    const requestedOrgId = c.req.header('x-org-id') || user.orgId;
    if (!requestedOrgId) {
      return c.json(
        {
          success: false,
          error: {
            code: 'ORG_CONTEXT_REQUIRED',
            message: 'Active Organization ID required via token or x-org-id header',
          },
        },
        403
      );
    }

    c.set('orgId', requestedOrgId);

    // Owners and Admins have all permissions within their org
    if (user.role === 'OWNER' || user.role === 'ADMIN') {
      return next();
    }

    // Check specific granular permissions
    const userPermissions = user.permissions || [];
    const hasAll = requiredPermissions.every((perm) =>
      userPermissions.includes(perm)
    );

    if (!hasAll) {
      return c.json(
        {
          success: false,
          error: {
            code: 'FORBIDDEN',
            message: `Insufficient privileges. Missing permissions: ${requiredPermissions.join(', ')}`,
          },
        },
        403
      );
    }

    await next();
  };
}

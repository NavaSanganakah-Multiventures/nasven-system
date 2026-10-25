/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Granular Multi-Tenant RBAC & Role Check Middleware
 */

import { Context, Next } from 'hono';
import { AuthenticatedUser } from './auth.middleware';

/**
 * Ensures user role is within the allowed roles list.
 */
export function rbacMiddleware(allowedRoles: string[]) {
  return async (c: Context, next: Next) => {
    const user: AuthenticatedUser | undefined = c.get('user');

    if (!user) {
      return c.json(
        { success: false, error: { code: 'UNAUTHORIZED', message: 'Authentication required' } },
        401
      );
    }

    if (user.isSuperAdmin) {
      return next();
    }

    const requestedOrgId = c.req.header('x-org-id') || user.orgId;
    if (!requestedOrgId) {
      return c.json(
        {
          success: false,
          error: { code: 'ORG_REQUIRED', message: 'Organization ID required' },
        },
        403
      );
    }
    c.set('orgId', requestedOrgId);

    if ((user.role && allowedRoles.includes(user.role)) || user.role === 'OWNER') {
      return next();
    }

    return c.json(
      {
        success: false,
        error: { code: 'FORBIDDEN', message: `Role ${user.role} is not permitted for this action` },
      },
      403
    );
  };
}

/**
 * Ensures user has specific granular permissions.
 */
export function requirePermission(...requiredPermissions: string[]) {
  return async (c: Context, next: Next) => {
    const user: AuthenticatedUser | undefined = c.get('user');

    if (!user) {
      return c.json(
        { success: false, error: { code: 'UNAUTHORIZED', message: 'User context not found' } },
        401
      );
    }

    if (user.isSuperAdmin) {
      return next();
    }

    const requestedOrgId = c.req.header('x-org-id') || user.orgId;
    if (!requestedOrgId) {
      return c.json(
        {
          success: false,
          error: { code: 'ORG_CONTEXT_REQUIRED', message: 'Active Organization ID required' },
        },
        403
      );
    }
    c.set('orgId', requestedOrgId);

    if (user.role === 'OWNER' || user.role === 'ADMIN') {
      return next();
    }

    const userPermissions = user.permissions || [];
    const hasAll = requiredPermissions.every((perm) => userPermissions.includes(perm));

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

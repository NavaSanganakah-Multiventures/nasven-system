/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Granular Multi-Tenant RBAC & Role Check Middleware
 */

import { Context, Next } from 'hono';
import { AuthenticatedUser } from './auth.middleware';
import { env } from '../core/config/env';
import { extractClientIp, isIpAllowed, verifyEmergencyRescueKey } from '../core/security/ip-guard';
import { db } from '../core/db/pool';
import { SecurityAuditService } from '../modules/auth/security-audit.service';

function recordPerimeterRejection(c: Context, clientIp: string, user?: AuthenticatedUser) {
  SecurityAuditService.recordEvent({
    userId: user?.userId,
    email: user?.email || 'unauthorized_network',
    eventType: 'IP_PERIMETER_BLOCKED',
    severity: 'CRITICAL',
    ipAddress: clientIp,
    userAgent: c.req.header('user-agent'),
    metadata: { path: c.req.path, method: c.req.method },
  }).catch(() => {});
}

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

    // Security: org context comes ONLY from the verified JWT (issued at
    // login/refresh/switch-org). The x-org-id header is deliberately IGNORED
    // for non-superadmins — previously it allowed any OWNER to access another
    // organization's data without membership verification.
    const requestedOrgId = user.orgId;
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
 * Enforces IP whitelisting on administrative gateways.
 * If client IP is not in ADMIN_ALLOWED_IPS (and rescue key is not provided), rejects with 403.
 */
export function adminIpGuardMiddleware() {
  return async (c: Context, next: Next) => {
    const clientIp = extractClientIp(c);
    const isAllowed = isIpAllowed(clientIp, env.ADMIN_ALLOWED_IPS);

    if (!isAllowed && !verifyEmergencyRescueKey(c)) {
      recordPerimeterRejection(c, clientIp);
      return c.json(
        {
          success: false,
          error: {
            code: 'FORBIDDEN_IP_RESTRICTED',
            message: `Access denied: Client IP ${clientIp} is not authorized for administrative operations.`,
            clientIp,
          },
        },
        403
      );
    }

    c.set('clientIp', clientIp);
    return next();
  };
}

/**
 * Strictly restricts access to System Superadmin (OWNER of platform) only.
 * Normal tenant owners, school admins, and students are immediately blocked with HTTP 403.
 * Also verifies client IP against ADMIN_ALLOWED_IPS (Defense in Depth).
 */
export function superAdminOnlyMiddleware() {
  return async (c: Context, next: Next) => {
    const user: AuthenticatedUser | undefined = c.get('user');

    if (!user) {
      return c.json(
        { success: false, error: { code: 'UNAUTHORIZED', message: 'Authentication required' } },
        401
      );
    }

    if (!user.isSuperAdmin) {
      return c.json(
        {
          success: false,
          error: {
            code: 'FORBIDDEN_SUPERADMIN_ONLY',
            message: 'Access denied: Master System Superadmin privileges required.',
          },
        },
        403
      );
    }

    // The claim is only as fresh as the token (up to 2h). The database is the
    // authority: a demoted superadmin must lose access now, not at token
    // expiry — the same recheck the OAuth client registry applies. Fail closed.
    let isSuperAdminNow = false;
    try {
      const res = await db.query<{ is_superadmin: boolean }>(
        'SELECT is_superadmin FROM users WHERE id = $1',
        [user.userId]
      );
      isSuperAdminNow = Boolean(res.rows[0]?.is_superadmin);
    } catch {
      isSuperAdminNow = false;
    }
    if (!isSuperAdminNow) {
      return c.json(
        {
          success: false,
          error: {
            code: 'FORBIDDEN_SUPERADMIN_ONLY',
            message: 'Access denied: Master System Superadmin privileges required.',
          },
        },
        403
      );
    }

    // IP Whitelist Check for Superadmin
    const clientIp = extractClientIp(c);
    const isAllowed = isIpAllowed(clientIp, env.ADMIN_ALLOWED_IPS);
    if (!isAllowed && !verifyEmergencyRescueKey(c)) {
      recordPerimeterRejection(c, clientIp);
      return c.json(
        {
          success: false,
          error: {
            code: 'FORBIDDEN_IP_RESTRICTED',
            message: `Access denied: Client IP ${clientIp} is not authorized for administrative operations.`,
            clientIp,
          },
        },
        403
      );
    }

    c.set('clientIp', clientIp);
    return next();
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

    // Org context comes only from the verified JWT — the x-org-id header is
    // deliberately ignored here too (same security policy as rbacMiddleware).
    const requestedOrgId = user.orgId;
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

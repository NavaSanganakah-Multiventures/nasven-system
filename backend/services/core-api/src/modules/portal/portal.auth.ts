/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Client Portal — Auth & Scoping Helper (Rule 16 §1, Rule 02)
 *
 * Enforces dual-access control:
 * 1. Superadmin: can act on behalf of any client organization (?orgId=...).
 * 2. Client Organization Member (OWNER / ADMIN): strictly bound to user.orgId.
 */

import { Context, Next } from 'hono';
import { isUuid } from './portal.types';

/**
 * Resolves target orgId for portal actions:
 * - Superadmin: accepts ?orgId=... query param or body.orgId, falling back to user.orgId.
 * - Client Org Member (OWNER / ADMIN): strictly bound to user.orgId.
 */
export function resolvePortalOrgId(c: Context, explicitOrgId?: string): string | null {
  const user = c.get('user');
  if (!user) return null;

  if (user.isSuperAdmin) {
    if (explicitOrgId && isUuid(explicitOrgId)) return explicitOrgId;
    const fromQuery = c.req.query('orgId');
    if (fromQuery && isUuid(fromQuery)) return fromQuery;
    const activeHeader = c.req.header('x-organization-id');
    if (activeHeader && isUuid(activeHeader)) return activeHeader;
    return isUuid(user.orgId) ? user.orgId : null;
  }

  // Non-superadmin: mathematically restricted to their own organization
  return isUuid(user.orgId) ? user.orgId : null;
}

/**
 * RBAC middleware: permits Superadmins OR users who are OWNER/ADMIN of an organization.
 */
export async function portalRbacMiddleware(c: Context, next: Next) {
  const user = c.get('user');
  if (!user) {
    return c.json(
      { success: false, error: { code: 'UNAUTHORIZED', message: 'Authentication required' } },
      401
    );
  }

  if (user.isSuperAdmin) {
    return await next();
  }

  const role = String(user.role || '').toUpperCase();
  if (role === 'OWNER' || role === 'ADMIN') {
    return await next();
  }

  return c.json(
    {
      success: false,
      error: { code: 'FORBIDDEN', message: 'Client portal access requires OWNER or ADMIN role' },
    },
    403
  );
}

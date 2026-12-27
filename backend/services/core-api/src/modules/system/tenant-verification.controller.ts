/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Tenant Verification Controller
 * Superadmin-only verification lifecycle: pending queue, verify, reject, suspend.
 */

import { Context } from 'hono';
import { db } from '../../core/db/pool';
import { logger, sanitizeLogError } from '../../core/observability/logger';

function isSuperadmin(c: Context): boolean {
  return Boolean(c.get('user')?.isSuperAdmin);
}

export class TenantVerificationController {
  /** Lists organizations awaiting verification (superadmin queue). */
  public static async listPending(c: Context) {
    if (!isSuperadmin(c)) {
      return c.json(
        { success: false, error: { code: 'FORBIDDEN', message: 'Only a superadmin may view the verification queue' } },
        403
      );
    }
    try {
      const res = await db.query(
        `SELECT o.id, o.name, o.slug, o.org_type, o.verification_status,
                o.contact_email, o.contact_phone, o.created_at,
                u.email AS owner_email, u.full_name AS owner_name
         FROM organizations o
         LEFT JOIN organization_members om ON om.org_id = o.id AND om.role = 'OWNER'
         LEFT JOIN users u ON u.id = om.user_id
         WHERE o.verification_status = 'PENDING'
         ORDER BY o.created_at ASC`
      );
      return c.json({ success: true, data: { total: res.rows.length, tenants: res.rows } });
    } catch (err) {
      logger.error('tenant_verification.list_pending_failed', { error: sanitizeLogError(err) });
      return c.json(
        { success: false, error: { code: 'LIST_PENDING_FAILED', message: 'Pending tenants could not be loaded.' } },
        500
      );
    }
  }

  /** Verifies an organization (superadmin action). */
  public static async verify(c: Context) {
    if (!isSuperadmin(c)) {
      return c.json(
        { success: false, error: { code: 'FORBIDDEN', message: 'Only a superadmin may verify organizations' } },
        403
      );
    }
    const orgId = c.req.param('id');
    try {
      const res = await db.query(
        `UPDATE organizations
         SET verification_status = 'VERIFIED', verified_at = CURRENT_TIMESTAMP,
             verified_by = $2, rejection_reason = NULL, updated_at = CURRENT_TIMESTAMP
         WHERE id = $1
         RETURNING id, name, verification_status`,
        [orgId, c.get('user')?.userId]
      );
      if (res.rows.length === 0) {
        return c.json({ success: false, error: { code: 'NOT_FOUND', message: 'Organization not found' } }, 404);
      }
      return c.json({
        success: true,
        message: `Organization "${res.rows[0].name}" verified successfully`,
        data: res.rows[0],
      });
    } catch (err) {
      logger.error('tenant_verification.verify_failed', { error: sanitizeLogError(err) });
      return c.json(
        { success: false, error: { code: 'VERIFY_TENANT_FAILED', message: 'Organization could not be verified.' } },
        500
      );
    }
  }

  /** Rejects an organization with a reason (superadmin action). */
  public static async reject(c: Context) {
    if (!isSuperadmin(c)) {
      return c.json(
        { success: false, error: { code: 'FORBIDDEN', message: 'Only a superadmin may reject organizations' } },
        403
      );
    }
    const orgId = c.req.param('id');
    const body = await c.req.json<Record<string, any>>().catch(() => ({} as Record<string, any>));
    if (!body.reason) {
      return c.json(
        { success: false, error: { code: 'INVALID_INPUT', message: 'reason is required' } },
        400
      );
    }
    try {
      const res = await db.query(
        `UPDATE organizations
         SET verification_status = 'REJECTED', rejection_reason = $2, updated_at = CURRENT_TIMESTAMP
         WHERE id = $1
         RETURNING id, name, verification_status`,
        [orgId, body.reason]
      );
      if (res.rows.length === 0) {
        return c.json({ success: false, error: { code: 'NOT_FOUND', message: 'Organization not found' } }, 404);
      }
      return c.json({
        success: true,
        message: `Organization "${res.rows[0].name}" rejected`,
        data: res.rows[0],
      });
    } catch (err) {
      logger.error('tenant_verification.reject_failed', { error: sanitizeLogError(err) });
      return c.json(
        { success: false, error: { code: 'REJECT_TENANT_FAILED', message: 'Organization could not be rejected.' } },
        500
      );
    }
  }

  /** Suspends (deactivates) an organization (superadmin action). */
  public static async suspend(c: Context) {
    if (!isSuperadmin(c)) {
      return c.json(
        { success: false, error: { code: 'FORBIDDEN', message: 'Only a superadmin may suspend organizations' } },
        403
      );
    }
    const orgId = c.req.param('id');
    try {
      const res = await db.query(
        `UPDATE organizations SET is_active = FALSE, updated_at = CURRENT_TIMESTAMP
         WHERE id = $1
         RETURNING id, name, is_active`,
        [orgId]
      );
      if (res.rows.length === 0) {
        return c.json({ success: false, error: { code: 'NOT_FOUND', message: 'Organization not found' } }, 404);
      }
      return c.json({
        success: true,
        message: `Organization "${res.rows[0].name}" suspended`,
        data: res.rows[0],
      });
    } catch (err) {
      logger.error('tenant_verification.suspend_failed', { error: sanitizeLogError(err) });
      return c.json(
        { success: false, error: { code: 'SUSPEND_TENANT_FAILED', message: 'Organization could not be suspended.' } },
        500
      );
    }
  }

  /** Activates (un-suspends) an organization (superadmin action). */
  public static async activate(c: Context) {
    if (!isSuperadmin(c)) {
      return c.json(
        { success: false, error: { code: 'FORBIDDEN', message: 'Only a superadmin may activate organizations' } },
        403
      );
    }
    const orgId = c.req.param('id');
    try {
      const res = await db.query(
        `UPDATE organizations SET is_active = TRUE, updated_at = CURRENT_TIMESTAMP
         WHERE id = $1
         RETURNING id, name, is_active`,
        [orgId]
      );
      if (res.rows.length === 0) {
        return c.json({ success: false, error: { code: 'NOT_FOUND', message: 'Organization not found' } }, 404);
      }
      return c.json({
        success: true,
        message: `Organization "${res.rows[0].name}" activated successfully`,
        data: res.rows[0],
      });
    } catch (err) {
      logger.error('tenant_verification.activate_failed', { error: sanitizeLogError(err) });
      return c.json(
        { success: false, error: { code: 'ACTIVATE_TENANT_FAILED', message: 'Organization could not be activated.' } },
        500
      );
    }
  }
}
/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * System & Database Migrations Controller
 * Enterprise-grade programmatic DDL migrations over API.
 */

import { Context } from 'hono';
import { migrator } from '../../core/db/migrator';
import { env } from '../../core/config/env';
import { db } from '../../core/db/pool';
import { TenantService } from './tenant.service';
import { safeCompare } from '../../core/security/ip-guard';
import { publicErrorMessage } from '../../core/http/error-response';

export class SystemController {
  /**
   * Retrieves status of all migrations (applied and pending).
   */
  public static async getMigrationStatus(c: Context) {
    try {
      const status = await migrator.getStatus();
      const appliedCount = status.filter((m) => m.applied).length;
      const pendingCount = status.length - appliedCount;

      return c.json({
        success: true,
        data: {
          total: status.length,
          appliedCount,
          pendingCount,
          migrations: status,
        },
      });
    } catch (err: any) {
      return c.json(
        { success: false, error: { code: 'STATUS_FAILED', message: publicErrorMessage(err) } },
        500
      );
    }
  }

  /**
   * Applies all pending migrations in atomic transactions.
   * Secured via X-Migration-Secret header or SuperAdmin JWT.
   */
  public static async applyMigrations(c: Context) {
    const providedSecret = c.req.header('X-Migration-Secret');
    const user = c.get('user');

    // Constant-time comparison (review L5 class) — the secret is a second
    // factor only; the primary credential is the superadmin JWT.
    const secretMatches =
      Boolean(providedSecret) && safeCompare(providedSecret as string, env.MIGRATION_ADMIN_SECRET);
    const isAuthorized = user?.isSuperAdmin === true || secretMatches;

    if (!isAuthorized) {
      return c.json(
        {
          success: false,
          error: {
            code: 'FORBIDDEN',
            message: 'Valid X-Migration-Secret header or SuperAdmin privileges required',
          },
        },
        403
      );
    }

    try {
      const result = await migrator.applyPending();
      return c.json({
        success: true,
        message:
          result.appliedCount > 0
            ? `Successfully applied ${result.appliedCount} database migration(s)`
            : 'Database schema is already up to date. No pending migrations.',
        data: result,
      });
    } catch (err: any) {
      return c.json(
        {
          success: false,
          error: {
            code: 'MIGRATION_EXECUTION_FAILED',
            message: publicErrorMessage(err),
          },
        },
        500
      );
    }
  }

  /**
   * Lists all organizations/tenants with subscription details.
   */
  public static async listTenants(c: Context) {
    try {
      const res = await db.query(`
        SELECT o.id, o.name, o.slug, o.org_type, o.is_active, o.created_at,
               s.plan_id, s.status AS subscription_status
        FROM organizations o
        LEFT JOIN organization_subscriptions s ON o.id = s.org_id
        ORDER BY o.created_at DESC
      `);
      return c.json({
        success: true,
        data: {
          total: res.rows.length,
          tenants: res.rows,
        },
      });
    } catch (err: any) {
      return c.json(
        { success: false, error: { code: 'LIST_TENANTS_FAILED', message: publicErrorMessage(err) } },
        500
      );
    }
  }

  /**
   * Creates a new organization (school/gurukul/business) with its OWNER account.
   * Restricted to superadmins — this is how new schools onboard.
   */
  public static async createTenant(c: Context) {
    const user = c.get('user');
    if (!user?.isSuperAdmin) {
      return c.json(
        {
          success: false,
          error: { code: 'FORBIDDEN', message: 'Only a superadmin may create new organizations' },
        },
        403
      );
    }

    try {
      const body = await c.req.json();
      if (!body.name || !body.ownerEmail || !body.ownerName || !body.ownerPassword) {
        return c.json(
          {
            success: false,
            error: {
              code: 'INVALID_INPUT',
              message: 'name, ownerEmail, ownerName and ownerPassword are required',
            },
          },
          400
        );
      }
      if (body.ownerPassword.length < 8) {
        return c.json(
          {
            success: false,
            error: { code: 'WEAK_PASSWORD', message: 'ownerPassword must be at least 8 characters long' },
          },
          400
        );
      }
      const result = await TenantService.createOrganization(body);
      return c.json(
        {
          success: true,
          message: `Organization "${body.name}" created with its OWNER account`,
          data: result,
        },
        201
      );
    } catch (err: any) {
      return c.json(
        { success: false, error: { code: 'CREATE_TENANT_FAILED', message: publicErrorMessage(err) } },
        400
      );
    }
  }
}


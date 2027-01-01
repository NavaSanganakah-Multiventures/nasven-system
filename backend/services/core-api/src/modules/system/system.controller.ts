/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * System & Database Migrations Controller
 * Enterprise-grade programmatic DDL migrations over API.
 */

import { Context } from 'hono';
import { getHttpMigrationStatus, applyHttpMigrations } from '../../core/adapters/migrations/http-migrations';
import { env } from '../../core/config/env';
import { db } from '../../core/db/pool';
import { CryptoEngine } from '../../core/security/crypto';
import { TenantService } from './tenant.service';

export class SystemController {
  /**
   * Retrieves status of all migrations (applied and pending).
   */
  public static async getMigrationStatus(c: Context) {
    try {
      const status = await getHttpMigrationStatus();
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
        { success: false, error: { code: 'STATUS_FAILED', message: 'Failed to load system status' } },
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

    let isSuperAdminNow = false;
    if (user?.userId && user?.isSuperAdmin) {
      const check = await db.query<{ is_superadmin: boolean }>(
        'SELECT is_superadmin FROM users WHERE id = $1',
        [user.userId]
      ).catch(() => ({ rows: [] as Array<{ is_superadmin: boolean }> }));
      isSuperAdminNow = Boolean(check.rows[0]?.is_superadmin);
    }

    const isAuthorized =
      CryptoEngine.safeSecretEqual(providedSecret, env.MIGRATION_ADMIN_SECRET) || isSuperAdminNow;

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
      const result = await applyHttpMigrations();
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
            message: 'Migration execution failed — see server logs',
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
      // Bounded, searchable listing (Rule 17 §9). Test residue is
      // excluded unless it is asked for by name, so the console shows clients.
      const q = (c.req.query('q') || '').trim();
      const includeTest = c.req.query('includeTest') === 'true';
      const onlyTest = c.req.query('onlyTest') === 'true';
      const limit = Math.min(Math.max(Number(c.req.query('limit')) || 50, 1), 200);
      const offset = Math.max(Number(c.req.query('offset')) || 0, 0);
      const like = `%${q}%`;

      const where = `
        WHERE ($1::boolean OR o.is_test = FALSE)
          AND ($2::boolean = FALSE OR o.is_test = TRUE)
          AND ($3::text = '' OR o.name ILIKE $4 OR o.slug ILIKE $4 OR COALESCE(o.contact_email, '') ILIKE $4)
      `;
      const params = [includeTest, onlyTest, q, like];

      const res = await db.query(
        `SELECT o.id, o.name, o.slug, o.org_type, o.is_active, o.created_at,
                o.created_via, o.is_test, o.verification_status,
                s.plan_id, s.status AS subscription_status
         FROM organizations o
         LEFT JOIN organization_subscriptions s ON o.id = s.org_id
         ${where}
         ORDER BY o.created_at DESC
         LIMIT $5 OFFSET $6`,
        [...params, limit, offset]
      );

      const countRes = await db.query(
        `SELECT count(*)::int AS total FROM organizations o ${where}`,
        params
      );

      return c.json({
        success: true,
        data: {
          total: countRes.rows[0]?.total ?? res.rows.length,
          limit,
          offset,
          tenants: res.rows,
        },
      });
    } catch (err: any) {
      return c.json(
        { success: false, error: { code: 'LIST_TENANTS_FAILED', message: 'Failed to list tenants' } },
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
      const body = await c.req.json<Record<string, any>>().catch(() => null);
      if (!body || !body.name || !body.ownerEmail || !body.ownerName || !body.ownerPassword) {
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
      const result = await TenantService.createOrganization(body as Parameters<typeof TenantService.createOrganization>[0]);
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
        { success: false, error: { code: 'CREATE_TENANT_FAILED', message: 'Failed to create tenant' } },
        400
      );
    }
  }
}


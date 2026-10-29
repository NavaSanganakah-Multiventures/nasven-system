/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * System & Database Migrations Controller
 * Enterprise-grade programmatic DDL migrations over API.
 */

import { Context } from 'hono';
import { migrator } from '../../core/db/migrator';
import { env } from '../../core/config/env';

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
        { success: false, error: { code: 'STATUS_FAILED', message: err.message } },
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

    const isAuthorized =
      providedSecret === env.MIGRATION_ADMIN_SECRET || user?.isSuperAdmin;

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
            message: err.message,
          },
        },
        500
      );
    }
  }
}

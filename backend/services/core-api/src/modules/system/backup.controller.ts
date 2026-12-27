/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Sovereign Backup & Disaster Recovery Controller
 */

import { Context } from 'hono';
import { logger, sanitizeLogError } from '../../core/observability/logger';
import { BackupService } from './backup.service';

export class BackupController {
  public static async getStatus(c: Context) {
    try {
      const status = await BackupService.getStatus();
      return c.json({ success: true, data: status });
    } catch (err) {
      logger.error('backup.status_failed', { error: sanitizeLogError(err) });
      return c.json({ success: false, error: { code: 'BACKUP_STATUS_FAILED', message: 'Backup status could not be read.' } }, 500);
    }
  }

  public static async listSnapshots(c: Context) {
    try {
      const snapshots = await BackupService.listSnapshots();
      return c.json({
        success: true,
        data: {
          total: snapshots.length,
          snapshots,
        },
      });
    } catch (err) {
      logger.error('backup.list_snapshots_failed', { error: sanitizeLogError(err) });
      return c.json({ success: false, error: { code: 'BACKUP_LIST_FAILED', message: 'Backup snapshots could not be listed.' } }, 500);
    }
  }

  public static async triggerBackup(c: Context) {
    try {
      const res = await BackupService.triggerBackup();
      return c.json({ success: true, data: res }, 202);
    } catch (err) {
      logger.error('backup.trigger_failed', { error: sanitizeLogError(err) });
      return c.json({ success: false, error: { code: 'BACKUP_TRIGGER_FAILED', message: 'Backup could not be started.' } }, 500);
    }
  }
}

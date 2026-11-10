/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Sovereign Backup & Disaster Recovery Controller
 */

import { Context } from 'hono';
import { BackupService } from './backup.service';
import { publicErrorMessage } from '../../core/http/error-response';

export class BackupController {
  public static async getStatus(c: Context) {
    try {
      const status = await BackupService.getStatus();
      return c.json({ success: true, data: status });
    } catch (err: any) {
      return c.json({ success: false, error: { code: 'BACKUP_STATUS_FAILED', message: publicErrorMessage(err) } }, 500);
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
    } catch (err: any) {
      return c.json({ success: false, error: { code: 'BACKUP_LIST_FAILED', message: publicErrorMessage(err) } }, 500);
    }
  }

  public static async triggerBackup(c: Context) {
    try {
      const res = await BackupService.triggerBackup();
      return c.json({ success: true, data: res }, 202);
    } catch (err: any) {
      return c.json({ success: false, error: { code: 'BACKUP_TRIGGER_FAILED', message: publicErrorMessage(err) } }, 500);
    }
  }
}

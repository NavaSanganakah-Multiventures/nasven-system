/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Sovereign Backup Service — Snapshot Manifest, History & Trigger Engine
 */

import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { assertLocalBackupHost, assertBackupEngineAvailable } from '../../core/adapters/backup/host-guard';

export interface BackupSnapshot {
  snapshotName: string;
  filePath: string;
  sizeBytes: number;
  sizeFormatted: string;
  createdAt: string;
  encryption: string;
  r2Synced?: boolean;
}

export interface BackupStatus {
  lastBackupAt: string | null;
  lastSnapshotName: string | null;
  totalSnapshots: number;
  status: 'IDLE' | 'IN_PROGRESS' | 'COMPLETED' | 'FAILED';
  lastSizeFormatted?: string;
  r2Synced?: boolean;
}

let isBackupRunning = false;

export class BackupService {
  private static getBackupDir(): string {
    return process.env.NASVEN_BACKUP_DIR || (process.platform === 'win32' ? './tmp_backups' : '/var/nasven/backups');
  }

  public static async getStatus(): Promise<BackupStatus> {
    assertLocalBackupHost();
    const backupDir = this.getBackupDir();
    const statusPath = path.join(backupDir, 'last_backup.json');

    let totalSnapshots = 0;
    if (fs.existsSync(backupDir)) {
      totalSnapshots = fs.readdirSync(backupDir).filter((f) => f.endsWith('.tar')).length;
    }

    if (isBackupRunning) {
      return {
        lastBackupAt: null,
        lastSnapshotName: null,
        totalSnapshots,
        status: 'IN_PROGRESS',
      };
    }

    if (fs.existsSync(statusPath)) {
      try {
        const raw = fs.readFileSync(statusPath, 'utf-8');
        const data = JSON.parse(raw);
        return {
          lastBackupAt: data.timestamp || null,
          lastSnapshotName: data.snapshotName || null,
          lastSizeFormatted: data.size || undefined,
          r2Synced: data.r2Synced ?? false,
          totalSnapshots,
          status: 'COMPLETED',
        };
      } catch {
        // Fallback to reading file stats
      }
    }

    return {
      lastBackupAt: null,
      lastSnapshotName: null,
      totalSnapshots,
      status: 'IDLE',
    };
  }

  public static async listSnapshots(): Promise<BackupSnapshot[]> {
    assertLocalBackupHost();
    const backupDir = this.getBackupDir();
    if (!fs.existsSync(backupDir)) {
      return [];
    }

    const files = fs.readdirSync(backupDir).filter((f) => f.startsWith('nasven_snapshot_') && f.endsWith('.tar'));
    const snapshots: BackupSnapshot[] = [];

    for (const f of files) {
      const fullPath = path.join(backupDir, f);
      const stat = fs.statSync(fullPath);
      const sizeMb = (stat.size / (1024 * 1024)).toFixed(2);

      snapshots.push({
        snapshotName: f.replace('.tar', ''),
        filePath: fullPath,
        sizeBytes: stat.size,
        sizeFormatted: `${sizeMb} MB`,
        createdAt: stat.mtime.toISOString(),
        encryption: 'AES-256-CBC',
      });
    }

    return snapshots.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  }

  public static async triggerBackup(): Promise<{ message: string; status: string }> {
    assertLocalBackupHost();
    if (isBackupRunning) {
      return { message: 'Backup is already in progress', status: 'IN_PROGRESS' };
    }

    // Resolve the engine before claiming or writing anything to disk.
    const scriptPath = path.resolve(process.cwd(), 'infrastructure/backups/nasven-backup-engine.sh');
    const available = process.platform !== 'win32' && fs.existsSync(scriptPath);
    assertBackupEngineAvailable(available);

    isBackupRunning = true;
    const backupDir = this.getBackupDir();
    if (!fs.existsSync(backupDir)) {
      fs.mkdirSync(backupDir, { recursive: true });
    }

    // In production or dev, trigger the bash engine
    if (available) {
      const proc = spawn('bash', [scriptPath], {
        detached: true,
        stdio: 'ignore',
        env: { ...process.env, NASVEN_BACKUP_DIR: backupDir },
      });
      proc.unref();

      setTimeout(() => {
        isBackupRunning = false;
      }, 5000);
    } else {
      // Mock / Dev fallback: write status file
      const snapshotName = `nasven_snapshot_${Date.now()}`;
      const mockBundle = path.join(backupDir, `${snapshotName}.tar`);
      fs.writeFileSync(mockBundle, 'MOCK_ENCRYPTED_SNAPSHOT_DATA');
      const statusFile = path.join(backupDir, 'last_backup.json');
      fs.writeFileSync(
        statusFile,
        JSON.stringify({
          success: true,
          snapshotName,
          timestamp: new Date().toISOString(),
          bundleFile: mockBundle,
          size: '1.2 MB',
          encryption: 'AES-256-CBC',
          r2Synced: false,
        })
      );
      isBackupRunning = false;
    }

    return { message: 'Encrypted backup process triggered successfully', status: 'QUEUED' };
  }
}

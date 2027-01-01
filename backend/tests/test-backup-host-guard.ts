import assert from 'node:assert/strict';
import { mkdtempSync, existsSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { env } from '../services/core-api/src/core/config/env';
import { BackupService } from '../services/core-api/src/modules/system/backup.service';

export async function checkBackupHostGuard(): Promise<void> {
  const root = mkdtempSync(path.join(tmpdir(), 'nasven-backup-guard-'));
  const vault = path.join(root, 'snapshots');
  const cwd = process.cwd();
  const saved = { PLATFORM: env.PLATFORM, RUNTIME: env.RUNTIME, IS_DEV_LIKE_ENV: env.IS_DEV_LIKE_ENV };
  const service = process.env.K_SERVICE;
  const dir = process.env.NASVEN_BACKUP_DIR;
  try {
    process.chdir(root); // synthetic isolated tree; the real backup script cannot run.
    process.env.NASVEN_BACKUP_DIR = vault;
    delete process.env.K_SERVICE;
    env.RUNTIME = 'node-vps';
    env.PLATFORM = 'cloud-run';
    await assert.rejects(BackupService.getStatus(), /Local backup engine/);
    await assert.rejects(BackupService.listSnapshots(), /Local backup engine/);
    await assert.rejects(BackupService.triggerBackup(), /Local backup engine/);
    assert.equal(existsSync(vault), false);
    env.PLATFORM = 'vps';
    process.env.K_SERVICE = 'synthetic-cloud-run';
    await assert.rejects(BackupService.triggerBackup(), /Local backup engine/);
    delete process.env.K_SERVICE;
    env.RUNTIME = 'workers';
    await assert.rejects(BackupService.getStatus(), /Local backup engine/);
    env.RUNTIME = 'node-vps';
    env.IS_DEV_LIKE_ENV = false;
    await assert.rejects(BackupService.triggerBackup(), /Backup engine is unavailable/);
    assert.equal(existsSync(vault), false);
    assert.equal((await BackupService.getStatus()).status, 'IDLE');
    assert.deepEqual(await BackupService.listSnapshots(), []);
    env.IS_DEV_LIKE_ENV = true;
    assert.equal((await BackupService.triggerBackup()).status, 'QUEUED');
    assert.equal((await BackupService.listSnapshots()).length, 1);
    console.log('[PASS] Local backup capability: managed denial, production missing-engine denial, isolated dev fixture');
  } finally {
    process.chdir(cwd);
    Object.assign(env, saved);
    if (service === undefined) delete process.env.K_SERVICE;
    else process.env.K_SERVICE = service;
    if (dir === undefined) delete process.env.NASVEN_BACKUP_DIR;
    else process.env.NASVEN_BACKUP_DIR = dir;
    rmSync(root, { recursive: true, force: true });
  }
}

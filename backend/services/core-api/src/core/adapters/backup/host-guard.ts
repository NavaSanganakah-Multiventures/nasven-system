import { env } from '../../config/env';

/** The legacy local snapshot engine is not a managed backup adapter. */
export function assertLocalBackupHost(): void {
  if (env.PLATFORM === 'cloud-run' || process.env.K_SERVICE?.trim() || env.RUNTIME === 'workers') {
    throw new Error('Local backup engine is unavailable on this runtime');
  }
}

/** Never synthesize a successful encrypted snapshot in production. */
export function assertBackupEngineAvailable(available: boolean): void {
  if (!available && !env.IS_DEV_LIKE_ENV) {
    throw new Error('Backup engine is unavailable');
  }
}

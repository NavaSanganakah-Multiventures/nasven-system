import { env } from '../../config/env';
import { migrator } from '../../db/migrator';

function managedRequestRuntime(): boolean {
  return env.PLATFORM === 'cloud-run' || Boolean(process.env.K_SERVICE?.trim());
}

/** Managed request instances have read-only access to migration status. */
export function getHttpMigrationStatus() {
  return migrator.getStatus(managedRequestRuntime());
}

/** Schema mutation belongs to a separately authorized migration job, not HTTP. */
export async function applyHttpMigrations() {
  if (managedRequestRuntime()) throw new Error('HTTP migration execution is unavailable on managed request compute');
  return migrator.applyPending();
}

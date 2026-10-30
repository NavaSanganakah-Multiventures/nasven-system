/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * CI Database Migration Runner
 * Executes all pending SQL migrations atomically inside BEGIN...COMMIT transactions.
 */

import { DatabaseMigrator } from '../../services/core-api/src/core/db/migrator';
import { db } from '../../services/core-api/src/core/db/pool';

async function runCiMigrations() {
  console.log('================================================================');
  console.log('--- NASVEN CI: DATABASE MIGRATION EXECUTION PIPELINE ---');
  console.log('================================================================\n');

  try {
    const migrator = DatabaseMigrator.getInstance();

    // 1. Check health
    const health = await db.checkHealth();
    console.log(`Database Connected: ${health.status} (${health.mode}, latency: ${health.latencyMs}ms)`);

    // 2. Verify no drift on already-applied migrations (immutability guard)
    const checks = await migrator.verifyChecksums();
    console.log(`Checksum verification passed for ${checks.verified} applied migration(s).`);

    // 3. Query initial status
    const initialStatus = await migrator.getStatus();
    const pendingBefore = initialStatus.filter((m) => !m.applied);
    console.log(`Discovered ${initialStatus.length} migration files on disk.`);
    console.log(`Pending to apply: ${pendingBefore.length}`);

    if (pendingBefore.length > 0) {
      console.log('\nApplying Pending Migrations:');
      for (const p of pendingBefore) {
        console.log(`  -> [PENDING] ${p.version}_${p.name}.sql`);
      }

      const result = await migrator.applyPending();
      console.log(`\nSuccessfully applied ${result.appliedCount} migration(s).`);
    } else {
      console.log('\nAll migrations are already applied and up to date.');
    }

    // 4. Final verification
    const finalStatus = await migrator.getStatus();
    const stillPending = finalStatus.filter((m) => !m.applied);

    if (stillPending.length > 0) {
      console.error(`\n[ERROR] Migration pipeline failed! Still pending: ${stillPending.length}`);
      process.exit(1);
    }

    console.log('\n[PASS] All database schema migrations verified and recorded in _schema_migrations.');
    process.exit(0);
  } catch (err: any) {
    console.error(`\n[FATAL] Migration pipeline failed: ${err.message}`);
    process.exit(1);
  }
}

runCiMigrations();

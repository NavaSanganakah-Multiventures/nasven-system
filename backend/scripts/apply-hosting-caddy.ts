/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Sovereign Hosting Panel — CLI Caddy Regeneration & Apply Helper
 *
 * Reads hosting_domains registry from PostgreSQL, generates Caddyfile,
 * stages it, and invokes /usr/local/sbin/nasven-caddy-apply.
 */

import { db } from '../services/core-api/src/core/db/pool';
import { HostingCaddyService } from '../services/core-api/src/modules/hosting/hosting.caddy.service';

async function main() {
  console.log('--- NASVEN HOSTING PANEL: CADDY APPLY PIPELINE ---');
  const res = await db.query('SELECT * FROM hosting_domains ORDER BY domain ASC');
  console.log(`Found ${res.rows.length} domain(s) in registry:`);
  for (const row of res.rows) {
    console.log(` - ${row.domain} -> port ${row.target_port} (enabled: ${row.is_enabled})`);
  }

  const caddyfile = HostingCaddyService.generateCaddyfile(res.rows as any);
  const outcome = HostingCaddyService.stageAndApply(caddyfile);
  console.log('\nStage & Apply outcome:');
  console.log(JSON.stringify(outcome, null, 2));

  await db.close();
  process.exit(outcome.applied ? 0 : 1);
}

main().catch(async (err) => {
  console.error('Fatal error during Caddy apply:', err);
  try {
    await db.close();
  } catch {
    // ignore
  }
  process.exit(1);
});

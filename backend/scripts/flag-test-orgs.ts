/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * One-off: flag test-residue organizations (Rule 16 §11.1, Rule 17 §3)
 *
 * Why this exists: the test suites created a real organization on every run
 * ("Plivo Enterprise Org …", "Marketplace Enterprise Org …", "CRM 360 Org …")
 * and nothing ever removed them. This script finds them and marks them
 * `is_test = true` so the console shows clients, not residue.
 *
 * It NEVER deletes anything (migration 0045 blocks deletes on real orgs).
 *
 * Usage:
 *   npx tsx backend/scripts/flag-test-orgs.ts            # dry run, prints only
 *   npx tsx backend/scripts/flag-test-orgs.ts --apply    # writes is_test = true
 */

import { Pool } from 'pg';
import { testResidueReasons } from '../services/core-api/src/modules/system/org-hygiene';

const APPLY = process.argv.includes('--apply');

interface OrgRow {
  id: string;
  name: string;
  slug: string;
  org_type: string;
  created_at: string;
  created_via: string | null;
  is_test: boolean;
  owner_emails: string[] | null;
}

async function main() {
  const pool = new Pool({
    host: process.env.PGHOST || '127.0.0.1',
    port: Number(process.env.PGPORT || 5432),
    database: process.env.PGDATABASE || 'nasven_db',
    user: process.env.PGUSER || 'nasven_user',
    password: process.env.PGPASSWORD || '',
  });

  try {
    const { rows } = await pool.query<OrgRow>(`
      SELECT o.id, o.name, o.slug, o.org_type, o.created_at, o.created_via, o.is_test,
             array_remove(array_agg(u.email), NULL) AS owner_emails
      FROM organizations o
      LEFT JOIN organization_members om ON om.org_id = o.id AND om.is_active = TRUE
      LEFT JOIN users u ON u.id = om.user_id
      GROUP BY o.id
      ORDER BY o.created_at ASC
    `);

    const flagged = rows
      .filter((row) => !row.is_test)
      .map((row) => ({ row, reasons: testResidueReasons({ name: row.name, slug: row.slug, ownerEmails: row.owner_emails }) }))
      .filter((entry) => entry.reasons.length > 0);

    console.log(`Organizations in database : ${rows.length}`);
    console.log(`Already flagged as test  : ${rows.filter((r) => r.is_test).length}`);
    console.log(`Looks like test residue  : ${flagged.length}\n`);

    for (const { row, reasons } of flagged) {
      console.log(`- ${row.name}  [${row.slug}]  created_via=${row.created_via || 'unknown'}`);
      console.log(`    id: ${row.id}`);
      console.log(`    why: ${reasons.join('; ')}`);
      console.log(`    owners: ${(row.owner_emails || []).join(', ') || '(none)'}\n`);
    }

    if (flagged.length === 0) {
      console.log('Nothing to flag. Nothing changed.');
      return;
    }

    if (!APPLY) {
      console.log('DRY RUN — nothing written. Re-run with --apply to set is_test = true on the rows above.');
      console.log('Rows are never deleted; review the list first, a false positive stays visible in the "test" tab.');
      return;
    }

    const ids = flagged.map((entry) => entry.row.id);
    const res = await pool.query(
      `UPDATE organizations SET is_test = TRUE, updated_at = CURRENT_TIMESTAMP
        WHERE id = ANY($1::uuid[]) AND is_test = FALSE`,
      [ids]
    );
    console.log(`Flagged ${res.rowCount} organization(s) as is_test = true. No rows deleted.`);
  } finally {
    await pool.end();
  }
}

main().catch((err) => {
  console.error('flag-test-orgs failed:', err.message);
  process.exit(1);
});

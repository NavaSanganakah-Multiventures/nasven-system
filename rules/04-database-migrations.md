# Rule 04 — Database & Migrations (डेटाबेस संविधान)

## 1. Additive Only

1. Schema changes are **additive** by default: `ADD COLUMN IF NOT EXISTS`,
   `CREATE TABLE IF NOT EXISTS`, `CREATE INDEX IF NOT EXISTS`. Controlled schema
   retirements (`DROP`) are allowed strictly under **§7** below.
2. **Never edit an already-applied migration.** Historical migrations are
   immutable. Any change or cleanup requires a NEW numbered migration file
   (`00NN_description.sql`) in `backend/shared/database/migrations/`.

## 2. Versioned & Atomic

1. Migrations run through the TypeScript engine
   (`backend/scripts/ci/run-migrations.ts` → `DatabaseMigrator`), tracked in
   `_schema_migrations` with platform-independent (LF-normalized) SHA-256
   checksums.
2. Each migration runs in a REAL single-connection transaction
   (BEGIN → work → COMMIT, ROLLBACK on error). `db.query('BEGIN')` is banned.
3. Drift detection: an applied migration whose file checksum changed = hard
   failure. Re-baselining requires an explicit, documented decision.
4. If a tracked file drifted, compare the recorded checksums across targets
   with the last successful release. Restore only the exact applied bytes
   through a reviewed correction PR. Put intended changes in a new migration.
   Stop on incompatible histories and document reconciliation before rollout.
   Never edit the migration ledger to make a check pass.

## 3. Roles & Ownership

1. `nasven_user` is the app role: LOGIN only, non-superuser, owner of
   `nasven_db` objects after bootstrap.
2. Extensions (uuid-ossp, pgcrypto) are created by the postgres superuser at
   bootstrap and stay superuser-owned.
3. Seeded demo credentials are CI/test-only. Production rotates the master
   admin password (system script 0006) and locks demo accounts.

## 4. Data & Multi-Tenancy

1. Every tenant-scoped table carries `org_id`; queries filter by it (CI
   verifies symmetry).
2. Direct SQL in application code must be parameterized (no string-built
   values). Migration SQL may include deterministic, idempotent reference
   data required by the application. Preserve operator-configured catalogue
   values and test retries. Never seed real credentials or customer data.

## 5. Local & CI Discipline

1. `ci:verify-db` (schema symmetry) and `ci:run-migrations` are part of CI.
2. Fresh-install chain (schema.sql → all migrations → indexes.sql) must pass
   before a migration PR merges. Indexes always apply AFTER migrations.

## 6. Numbering, Reserved Gaps & Schema Symmetry

1. Migration numbers are assigned **in order** at PR time. Two open PRs must never
   claim the same number — check `main` before you pick one.
2. A number may be intentionally reserved (documented in the migration header), e.g.
   `0035` is held for the payment gateway. A gap is legal only when the reason is
   written down in the next migration's header.
3. Every new table or column added by a migration MUST be mirrored in
   `backend/shared/database/schema.sql` so the fresh-install chain stays identical to
   the migration chain. If pre-creating a final table makes an immutable
   intermediate migration fail, document the owning migration range in the
   bootstrap file. Verify both fresh paths against the final database catalog.
   Run `ci:verify-db` on each, then replay and require zero pending changes.
   Also exercise an upgrade from the previous released migration set.
4. Every tenant-scoped table needs `org_id` plus a composite index
   (`(org_id, created_at DESC)` or a query-shaped equivalent). A table without both
   is not mergeable.
5. Cross-tenant safety is enforced by code review **and** the tenant-isolation CI
   guard: a query in `modules/**` that touches a tenant table without an `org_id`
   predicate fails the build.
6. Migration PRs also need the definition-of-done from Rule 06 §5.2: the fresh-install
   chain (schema → migrations → indexes) must pass locally before merge.

## 7. Non-Vedic Table Deprecation & Safe Drop Protocol (`ARTIFACTS IMPLEMENTED`, live apply gated)

To retire legacy non-Vedic modules (`crm`, `books`, `lms`, `desk`, `marketplace`,
`calls`, `social`, `marketing`, `portal`, `ai-staff`) cleanly per Rule 20 §4 without
breaking checksums or active Vedic services, every `DROP` migration MUST pass all
four gates:

1. **Historical Immutability Preserved:** Already-applied migrations (`0001–0059`)
   remain untouched so `_schema_migrations` SHA-256 verification never drifts.
2. **Gate 1 — Application Decoupled First:** Zero active TypeScript/Dart queries,
   foreign-key inserts, routes, or CI suites in `auth`, `astrology`, `vedic-os`,
   `yagya`, `subscriptions`, `payments`, `mobile`, or `astrology_offline` reference
   the target tables (Phases **D1–D3** merged prior to Phase **D4**).
3. **Gate 2 — Pre-Drop Verified Backup:** Before applying any drop migration on a
   live Neon or VPS database, take a timestamped `pg_dump` snapshot (Rule 11) and
   record the target commit SHA.
4. **Gate 3 & 4 — Atomic Symmetry & Clean CI Proof:** The dedicated cleanup migration
   (`00NN_retire_*.sql`, e.g. `DROP TABLE IF EXISTS ... CASCADE;`) MUST ship in the
   same PR with synchronized `backend/shared/database/schema.sql`,
   `backend/shared/database/indexes.sql`, and `backend/scripts/ci/verify-database-schema.ts`,
   and pass the full fresh-install chain + `ci:verify-db` locally and in CI.
   Phase D4 landed these artifacts as `0060_retire_non_vedic_tables.sql`; the
   verifier also asserts the retired tables and `crm_contact_id` columns are
   absent. Gate 2 (pre-drop `pg_dump` on R2) remains a manual, auditable step
   before the migration is applied to a live database. `event_outbox`,
   `subscription_plans` (including deactivated `plan_lms_*` rows) and the Vedic
   `ashram_seva_bookings` table are retained.


# Rule 04 — Database & Migrations (डेटाबेस संविधान)

## 1. Additive Only

1. Schema changes are **additive**: `ADD COLUMN IF NOT EXISTS`,
   `CREATE TABLE IF NOT EXISTS`, `CREATE INDEX IF NOT EXISTS`.
2. **Never edit an already-applied migration.** Historical migrations are
   immutable. A change requires a NEW numbered migration file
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
   values). Migrations may be raw DDL only.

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
   the migration chain. `ci:verify-db` runs on both paths.
4. Every tenant-scoped table needs `org_id` plus a composite index
   (`(org_id, created_at DESC)` or a query-shaped equivalent). A table without both
   is not mergeable.
5. Cross-tenant safety is enforced by code review **and** the tenant-isolation CI
   guard: a query in `modules/**` that touches a tenant table without an `org_id`
   predicate fails the build.
6. Migration PRs also need the definition-of-done from Rule 06 §5.2: the fresh-install
   chain (schema → migrations → indexes) must pass locally before merge.


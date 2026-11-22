# Database migrations — how they run

Date: 22-11-2026 · Status: **PLANNED** (workflow committed; secrets not yet added)

## The rule

The Worker never migrates. It cannot: a Worker has no filesystem, so it cannot
read `backend/shared/database/migrations/*.sql`. Migrations are applied by CI,
against the database, before any deploy that needs them.

```
push to main (migrations changed)
   → db-migrate.yml
       → apply pending migrations to Neon
       → verify the schema
   → deploy
```

## What it needs

One repository secret: **`NEON_DATABASE_URL`**.

Use the **direct** connection string, not the `-pooler` one:

```
postgresql://hyperdrive_user:PASSWORD@ep-xxxx.ap-southeast-1.aws.neon.tech/nasven_db?sslmode=require
                ^ no -pooler in the host                                   ^
```

Why direct: DDL and session-level locks need a real session. The workflow fails
early if the host contains `-pooler`.

Settings → Secrets and variables → Actions → New repository secret.

## Why `NODE_ENV=development` in the job

`env.ts` refuses to start in production unless every secret (JWT, storage, SMTP)
is present — a migration job needs none of them. What actually matters is
`ALLOW_MOCK_FALLBACK=false`: without it, a connection failure would fall back to
the in-memory mock and the run would "succeed" without touching Neon. With it,
the run throws.

## Safety, in order

| Guard | Where |
|---|---|
| Only `main` | `on.push.branches` |
| Two runs never overlap | `concurrency.group`, `cancel-in-progress: false` |
| Missing secret fails loudly | "Fail early" step |
| Pooled URL rejected | host check |
| Applied migrations are immutable | `migrator.verifyChecksums()` |
| Result is verified, not assumed | `ci:verify-database-schema` |

## Forward-only

Rule 04 keeps migrations additive. There is no `down` file, by design: a wrong
migration is corrected by a new one. The escape hatch is Neon's restore history
(6 hours on the free plan), not a rollback script.

## Running it by hand

```bash
export PGHOST=ep-xxxx.ap-southeast-1.aws.neon.tech
export PGPORT=5432
export PGUSER=hyperdrive_user
export PGPASSWORD='...'
export PGDATABASE=nasven_db
export NODE_ENV=development USE_REAL_DB=true ALLOW_MOCK_FALLBACK=false

npm run ci:run-migrations
npm run ci:verify-db
```

The same commands the workflow runs — nothing hidden.

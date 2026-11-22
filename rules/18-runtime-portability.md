# Rule 18 — Dual Runtime & Portability (दोहरा रनटाइम, एक कोड)

> **Status:** PLANNED → applies from the first Workers deployment onward.
> This rule exists so that moving between Cloudflare Workers and our own VPS
> stays a **configuration change**, never a rewrite.

---

## 1. Two runtimes, one codebase

| Runtime | Entry | Compute | Database | Storage | Mail | Scheduler |
|---|---|---|---|---|---|---|
| `workers` (primary) | `backend/services/core-api/src/worker.ts` | Cloudflare Workers | Neon PostgreSQL via Hyperdrive | R2 | Zoho Mail HTTP API | Queues + Cron Trigger |
| `node-vps` (fallback) | `backend/services/core-api/src/server.ts` | PM2 on VPS | same PostgreSQL (local or Neon) | local disk vault | SMTP (nodemailer) | `setInterval` |

1. Both runtimes serve **the same Hono app** (`src/index.ts`). Business code
   never knows which runtime it is on.
2. The database is PostgreSQL in **both** runtimes. SQL, placeholders (`$1`),
   migrations and JSONB are identical. This is the single biggest portability
   guarantee we have — do not give it up for a dialect convenience.

## 2. The Adapter Law (एडाप्टर नियम)

Every runtime-specific capability lives **only** under
`backend/services/core-api/src/core/adapters/`:

| Adapter | Interface | `workers` implementation | `node-vps` implementation |
|---|---|---|---|
| `db` | `query`, `transaction` | `pg` Client on `HYPERDRIVE.connectionString` | `pg` Pool on `127.0.0.1` |
| `storage` | `saveFile`, `getFile`, `deleteFile` | R2 binding | local disk vault |
| `mail` | `send` | Zoho Mail HTTP API | nodemailer SMTP |
| `scheduler` | `every(ms, job)`, `tick()` | Queues consumer + Cron Trigger | `setInterval` |
| `secrets` | `get(name)` | Worker secrets via `env` | `.env` via `process.loadEnvFile` |

Selection happens in the entry point, once, from `RUNTIME`
(`workers` | `node-vps`). **Never** write `if (runtime === ...)` inside a
controller, service or route.

## 3. Forbidden outside `core/adapters/` (CI-enforced)

These imports/calls may appear **only** in the adapter folder, the entry files
(`worker.ts`, `server.ts`) and `core/config/env.ts`:

1. `node:fs`, `fs` — Workers provides a **virtual, per-request** filesystem;
   writes do not persist. Disk is not a storage strategy.
2. `node:child_process` — no `spawn`, `exec`, `execFile`, `sudo` anywhere.
3. `nodemailer` — SMTP is not a portable transport.
4. `pg` — the driver is chosen by the `db` adapter only.
5. `setInterval` / long-lived timers — the scheduler adapter owns time.
6. `process.env` — read configuration through `core/config/env.ts` only.

Enforcement: `npm run ci:check-runtime-purity` (grep-based gate, added in PR-2).
A violation fails CI with the file and line, exactly like Rule 12's line limit.

## 4. Node.js compatibility on Workers

1. Set `compatibility_date` to **`2026-08-04` or later** (currently `2026-11-21`).
   From that date Cloudflare enables `nodejs_compat` **and `nodejs_compat_v2`**
   by default; the flags themselves are then ignored by Wrangler and should be
   omitted from new configs.
2. If the date is ever pinned earlier than `2026-08-04`, add
   `"compatibility_flags": ["nodejs_compat"]` — that also turns on v2 for dates
   from `2024-09-23`.
3. Never rely on `node:fs` for durability, and never rely on `node:tls` for
   outbound SMTP (TLS is only partially supported).
4. `pg` is supported through Hyperdrive; `node:crypto`, `node:path`,
   `node:buffer`, `node:process`, `node:stream`, `node:net` are native.

## 5. Portability gate (the actual guarantee)

CI must build **both** targets on every PR:

```
npm run build:node      # tsc + tsx entry check
npm run build:worker    # wrangler deploy --dry-run
```

1. Both green = the code is portable. One red = it is not, and the PR does not merge.
2. Moving hosts is then: change `RUNTIME`, change the connection string, redeploy.
   **No application code changes.**
3. Any PR that breaks one of the two builds must say so in its description and
   name the owner who accepted the loss of portability.

## 6. What stays on the VPS forever

Workers cannot host these, so the VPS is not going away entirely:

1. LiveKit / coturn media (WebRTC).
2. The Caddy hosting panel (`sudo`, certificate files, Caddyfile apply).
3. `pg_dump`-based backup scripts (unless Neon's own restore replaces them).

These must be reachable from the API as **plain HTTP services**, never as
in-process code, so that the API itself stays portable.

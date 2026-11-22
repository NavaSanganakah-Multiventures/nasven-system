# Cloudflare Workers architecture — plan

Date: 22-11-2026 · Owner: Director · Status: **PLANNED** (rules updated; no runtime code moved yet)
Repo: `nasven-system-temp-cloudflare` (working fork). Rules changed in this PR: `00`, `03`, `05`, new `18`.

## 1. The one sentence

The API runs on **Cloudflare Workers**, the database stays **PostgreSQL** (Neon via
Hyperdrive), files go to **R2**, and the **VPS stays as a working fallback** — so
moving back is a configuration change, not a rewrite.

## 2. Why this shape

| Option | Cost in rupees | Cost in weeks | Verdict |
|---|---|---|---|
| Workers + Hyperdrive + Neon | ~Rs 450–1,400/mo | 1–2 | **Chosen** |
| Workers + D1 | ~Rs 450/mo | 6–12 (SQLite rewrite: 52 migrations, 593 `$1`) | Rejected |
| VPS only | Rs 1,500–3,000/mo | 0 | Kept as fallback |
| workerd on our VPS | Rs 1,500+ | 4+ (we become the platform) | Rejected |

Rule: **the cheapest option is the one we can leave.** D1 is cheap monthly and
expensive forever.

## 3. Runtime contract (what makes portability real)

Everything runtime-specific is confined to `core/adapters/` (Rule 18):

```
core/adapters/
├── db.adapter.ts        pg Client (Hyperdrive)  |  pg Pool (127.0.0.1)
├── storage.adapter.ts   R2 binding              |  local disk vault
├── mail.adapter.ts      Zoho Mail HTTP API      |  nodemailer SMTP
├── scheduler.adapter.ts Queues + Cron Trigger   |  setInterval
└── secrets.adapter.ts   Worker env bindings     |  process.loadEnvFile
```

- Entry points pick the adapter set once: `worker.ts` (workers) or `server.ts` (node-vps).
- Business code imports **only** the adapter interfaces. No `if (runtime)` in controllers.
- CI runs `build:node` **and** `build:worker`. Both green = portable. This is a gate,
  not a promise.
- `ci:check-runtime-purity` fails the build if `node:fs`, `node:child_process`,
  `nodemailer`, `pg`, `setInterval` or `process.env` appears outside the adapter
  folder, the two entry files and `core/config/env.ts`.

## 4. Node.js compatibility — the flag question

Cloudflare's current docs, checked 22-11-2026:

- With `compatibility_date >= 2026-08-04`, Workers enable **`nodejs_compat` and
  `nodejs_compat_v2` by default**. The flags are then **ignored by Wrangler** and
  should be omitted from new configs.
- We therefore set `compatibility_date: "2026-11-21"` and **omit the flags**. If
  the date is ever pinned before `2026-08-04`, add `"nodejs_compat"`, which also
  turns on v2 for dates from `2024-09-23`.
- What we get: `node:crypto`, `node:path`, `node:buffer`, `node:process`,
  `node:stream`, `node:net`, `node:http` are native; `node:tls` is partial.
- `node:fs` exists but is a **virtual, per-request, in-memory filesystem**:
  `/bundle` is read-only, `/tmp` is writable but vanishes with the request. This
  is why storage must be R2 and why migrations cannot be read from disk.

## 5. File-by-file change list

| # | File | Change | PR |
|---|---|---|---|
| 1 | `core/config/env.ts` | drop module-load `fs`/`loadEnvFile`; read `env` bindings | 2 |
| 2 | `core/db/pool.ts` | `Pool` -> `Client` on `HYPERDRIVE.connectionString` | 2 |
| 3 | `core/adapters/storage.adapter.ts` | `fs` -> R2 (`put`/`get`/`delete`) | 2 |
| 4 | `core/email/mailer.service.ts` | nodemailer -> Zoho Mail HTTP API | 3 |
| 5 | `core/events/event.dispatcher.ts` | `setInterval` -> Queues consumer + cron `tick()` | 3 |
| 6 | `core/db/migrator.ts` | migrations run from CI against Neon, not from the Worker | 3 |
| 7 | `modules/hosting/*` | Caddy panel behind a flag (VPS-only service) | 3 |
| 8 | `modules/system/backup.service.ts` | `spawn('bash')` behind a flag (VPS-only service) | 3 |
| 9 | `next.config.ts` | drop `serverExternalPackages: ['pg','bcryptjs']` | 3 |

Unchanged: 546 `db.query()` calls, 593 `$1` placeholders, 52 migrations, all
controllers/services/routes, JWT + bcrypt, `astronomy-engine`, `tweetsodium`.

## 6. Bill control (बिल न बढ़े — इसका नियम)

1. **Workers Paid is the only subscription.** No Enterprise (usage-based billing
   already removes request caps; Enterprise is for SLAs and raised limits).
2. **Spending limit + budget alerts** at $5 / $10 / $20 in the Cloudflare dashboard,
   set on day one, before the first deploy.
3. **Neon stays Free** until the first paying customer. Then Launch with
   **scale-to-zero ON** (~Rs 175/mo) and **history window 1 day** (PITR storage is
   billed separately at $0.20/GB-month).
4. **Files in R2, never in the database.** Neon Free is 1 GB per project.
5. **Log retention 90 days** via `cleanup-cron.sql`, or the audit tables fill the
   database before the customers do.
6. **No new Cloudflare service without a written cost note** in this file.
7. Known heavy item: bcrypt cost 12 = **455 ms CPU per login** (measured). 30M
   CPU-ms/month covers ~66,000 logins. Revisit at 20,000 logins/month.

## 7. PR sequence

| PR | Branch | Files | What it proves |
|---|---|---|---|
| 1 | `feat/cf-rules-and-plan` | rules 00/03/05/18, AI_INSTRUCTIONS, this plan | the constitution allows it, the boundary is written |
| 2 | `feat/cf-adapters-db-storage` | 1, 2, 3 + `ci:check-runtime-purity` | the app runs on Workers against Neon |
| 3 | `feat/cf-queues-mail-vps-services` | 4–9 | dispatch, mail, VPS-only services isolated |

Each PR: ≤ 8 files, ≤ 400 diff lines, gates `tsc --noEmit`, `ci:check-limits`,
`ci:verify-db`, `test:vedic`, `worker:dry-run`.

## 8. Verification before traffic moves

1. `curl https://<worker>/health` returns 200/UP against Neon.
2. One full module exercised end-to-end on Workers (recommend `desk`, 430 lines).
3. Login + one JWT-protected route + one file upload to R2.
4. Cron fires once; dispatcher tick recorded in logs.
5. VPS rollback rehearsed once: flip DNS back, confirm `/health` on the VPS.

## 9. Status

- **IMPLEMENTED:** none of the Cloudflare runtime.
- **PARTIAL:** rules and this plan (this PR).
- **PLANNED:** PR-2 and PR-3.

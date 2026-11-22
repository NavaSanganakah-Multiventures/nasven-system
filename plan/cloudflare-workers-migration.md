# Cloudflare Workers migration — decision and plan

Date: 22-11-2026 · Owner: Director · Status: **PLANNED** (PR-1 lands the entry point and the config; nothing runs on Workers yet)

## 1. Decision

Host the Core API on **Cloudflare Workers**, keep **PostgreSQL** as the database,
serve media from **R2**, and run background dispatch on **Queues**.

| Layer | Chosen | Rejected | Why |
|---|---|---|---|
| Compute | Workers (Paid, $5/mo) | VPS-only | Fixed cost falls to ~Rs 450–1,200/mo |
| Database | PostgreSQL on Neon Free via **Hyperdrive** | D1, workerd-on-VPS | D1 is SQLite: 52 migrations, 593 `$1` placeholders, JSONB, plpgsql triggers, `uuid-ossp` — all rewritten |
| Object storage | R2 | Local disk vault | `storage.adapter.ts` is one file; R2 egress is free |
| Scheduler | Queues + one cron | `setInterval` | `EVENT_DISPATCH_INTERVAL_MS = 5000`; Cron minimum is 60s |
| Media (WebRTC) | LiveKit Cloud | coturn/LiveKit on Workers | Workers cannot host media |

**"Everything on Cloudflare" is not fully possible**: Cloudflare has no managed
Postgres. Hyperdrive is the bridge — the API stays on Cloudflare, the database
stays PostgreSQL, and the SQL does not change.

### Why not D1 (the money argument)

D1 is free-ish in rupees but expensive in engineering: it is SQLite, so the
entire data layer is rewritten and re-tested. Neon Free is Rs 0 with 1 GB per
project, 100 projects, 100 CU-hours per project per month, and it wakes itself
after idling. The rewrite costs weeks; Neon costs nothing. Therefore Neon.

### Why not workerd on our own VPS

`workerd` is the runtime, not the platform: no routing, no bindings, no KV/D1/R2,
no scheduler, and its own README says it is not a hardened sandbox. Self-hosting
it means becoming a platform operator while gaining none of Cloudflare's network.

## 2. What changes (9 files, 3 config files)

| # | File | Change |
|---|---|---|
| 1 | `backend/services/core-api/src/worker.ts` | **New** (this PR) — Workers entry: `fetch`, `scheduled`, `queue` |
| 2 | `infrastructure/cloudflare/wrangler.jsonc` | **New** (this PR) — Hyperdrive, R2, Queues, cron, `nodejs_compat` |
| 3 | `core/config/env.ts` | Drop module-load `fs` + `process.loadEnvFile`; read bindings |
| 4 | `core/db/pool.ts` | `new Pool()` -> `new Client()` on the Hyperdrive connection string |
| 5 | `core/adapters/storage.adapter.ts` | `fs` -> R2 binding; drop `ensureDirectories()` |
| 6 | `core/events/event.dispatcher.ts` | `setInterval` -> exported `tick()` on Queues/cron |
| 7 | `core/email/mailer.service.ts` | `nodemailer` SMTP -> Zoho Mail HTTP API |
| 8 | `core/db/migrator.ts` | No `fs`; migrations run from CI against Neon |
| 9 | `modules/hosting/hosting.caddy.service.ts` + `hosting.certificates.controller.ts` | `child_process` + `sudo` disabled behind a flag |
| 10 | `modules/system/backup.service.ts` | `spawn('bash')` disabled behind a flag |
| c1 | `package.json` | `worker:build`, `worker:dry-run` scripts (this PR) |
| c2 | `next.config.ts` | Drop `serverExternalPackages: ['pg','bcryptjs']` |

## 3. What does not change

- 546 `db.query()` calls, 593 `$1` placeholders, 52 migrations
- Every controller, service, route, middleware, and the Hono app itself
- JWT, bcrypt, SHA-256 via `node:crypto` (works under `nodejs_compat`)
- `astronomy-engine`, `tweetsodium` (pure JS)
- The 11 frontend apps — separate Workers, unchanged API contract

## 4. Measured risks

| Risk | Number | Mitigation |
|---|---|---|
| bcrypt CPU | **455 ms per hash** at `SALT_ROUNDS = 12` (measured on this codebase) | 30M CPU-ms/mo covers ~66,000 logins; revisit cost 11 or WebCrypto PBKDF2 later |
| `process.env` | 80 call sites | `nodejs_compat_populate_process_env` + Worker secrets |
| Dispatcher cadence | 5s today, Cron minimum 60s | Queues per event; cron only for cleanup |
| Free-tier CPU | 10 ms/request — a login needs 455 ms | Workers **Paid is mandatory**; free tier cannot log in |
| Neon storage | 1 GB/project; audit + webhook logs grow fastest | Files to R2, 90-day log cleanup, monthly `pg_database_size` check |

## 5. PR sequence

Each PR stays inside the Rule 14 limits (max 8 files, 400 diff lines) and passes
`ci:check-limits`, `ci:verify-db`, `test:vedic`, `npx tsc --noEmit`.

- **PR-1 `feat/cf-worker-entry`** — files 1, 2, c1. Additive only: `server.ts`
  is untouched, the VPS keeps running exactly as today, and the Worker entry is
  dead code until PR-2 wires the database.
- **PR-2 `feat/cf-hyperdrive-r2`** — files 3, 4, 5. Real cutover of DB and storage.
- **PR-3 `feat/cf-queues-and-mail`** — files 6, 7, 8, 9, 10, c2.

## 6. Rollback

The VPS deployment stays intact through all three PRs. Rollback is a DNS record:
point `api.nasven.com` back to the VPS IP. Target: **under 5 minutes**, no code
revert needed. This is why the three PRs are ordered, not batched.

## 7. Open items

- Neon region: pick India or Singapore (DPDP); confirm the current region list in
  the Neon console before creating the project.
- Queues vs 1-minute cron: **Queues** is the recommendation, pending the Director's call.
- LiveKit: decide LiveKit Cloud vs a small box before PR-3.

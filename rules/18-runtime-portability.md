# Rule 18 — Dual Runtime & Portability (दोहरा रनटाइम, एक कोड)

> **Status:** **PARTIAL** — `worker.ts`, `server.ts`, and four adapters (`db`, `mail`,
> `scheduler`, `storage`) exist; a `secrets` adapter and a single centralized
> runtime selector (`core/runtime/index.ts`, consolidating adapter checks across
> `env.ts`, `core/runtime/bindings.ts`, and each adapter `index.ts`) remain **PLANNED**.
>
> **Direction (08-12-2026):** `node-vps` is the only production runtime. It runs
> on the VPS as a Docker Compose stack via the same `server.ts`; the database is
> external Neon (`DATABASE_URL`). ~~Cloud Run is not used.~~ **Superseded
> 2027-01-02** (Rule 05 §2.2): the same `server.ts` (`node-vps`) also runs on
> Cloud Run as `nasven-core-api`, **Tested** but not serving production
> traffic until the Director approves cutover. The runtime name `node-vps` is
> compatibility metadata, not a requirement to use a VPS. The `workers` runtime is
> **retired but kept buildable** so the code can still be hosted there in an
> emergency. Moving hosts stays a **configuration change**, never a rewrite.

---

## 1. Two runtimes, one codebase

| Runtime | Entry | Compute | Database | Storage | Mail | Scheduler |
|---|---|---|---|---|---|---|
| `node-vps` (**production**) | `backend/services/core-api/src/server.ts` | Docker Compose on VPS | Neon PostgreSQL (`DATABASE_URL`, external) | local disk vault (R2 opt-in) | SMTP (`nodemailer`) | `setInterval` |
| `workers` (retired, buildable) | `backend/services/core-api/src/worker.ts` | Cloudflare Workers | PostgreSQL via Hyperdrive | R2 | Public SMTP (`mail.workers.ts`) | Cron Trigger (`tick()`) + DB Outbox |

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
| `mail` | `send` | SMTP via Cloudflare TCP sockets | nodemailer SMTP |
| `scheduler` | `start(job)`, `stop()` | Cron Trigger + DB outbox (no Queues) | `setInterval` |
| `secrets` *(PLANNED)* | `get(name)` | Worker secrets via `env` bindings | `.env` via `process.loadEnvFile` |

Selection happens in the entry point, once, from `RUNTIME`
(`workers` | `node-vps`). **Never** write `if (runtime === ...)` inside a
controller, service or route.

### 2.1 Storage on a managed Core: private R2, short-lived access (added 2027-01-02)

Status: **PLANNED rule; the code does not follow it yet.**

1. **R2 buckets are private.** No public bucket, no public listing. Access keys
   are scoped to one bucket (and prefix where the provider allows) and are
   never shared with the front ends.
2. **Files do not stream through Cloud Run.** After the Core API has checked
   authentication and tenant (`org_id`) authorization, it returns a
   short-lived presigned URL (download: 5 minutes or less; upload: a presigned
   PUT with size and content-type limits). Cloud Run is billed per request and
   per second and carries a response-size ceiling; proxying media through it
   costs money and adds a failure point.
3. Private-vault files keep the authorization check on every URL issue. The
   URL is never logged, and a public-zone file may be served from a public
   cache only through a separate, explicitly public path.
4. `STORAGE_DRIVER=local` on the VPS keeps the current Core-served path until
   the VPS is retired (Rule 05 §2.2 item 4).

**Today's gap (recorded, not fixed here):** `storage.controller.ts`
(`GET /api/v1/storage/files/:file_id` and the public route, around lines
191 to 198) calls `storageAdapter.getFile()`, which returns the whole file as
a `Buffer`, and sends it through the Core API even when `STORAGE_DRIVER=r2`.
`backend/docs/storage.md` describes this as a media proxy. Moving to
presigned URLs is a code change and an adapter-contract change (Rule 27); it is
a follow-up PR that must land before the Core API serves production media from
Cloud Run. This docs PR changes no code.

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

## 4. Node.js compatibility on Workers (legacy path)

> Applies only if the dormant `workers` path is ever revived. Production runs
> Node in Docker on the VPS and does not need these flags.

1. Set `compatibility_date` to **`2026-08-04` or later** (currently `2026-11-21`).
   From that date Cloudflare enables `nodejs_compat` **and `nodejs_compat_v2`**
   by default; the flags themselves are then ignored by Wrangler and should be
   omitted from new configs.
2. If the date is ever pinned earlier than `2026-08-04`, add
   `"compatibility_flags": ["nodejs_compat"]` — that also turns on v2 for dates
   from `2024-09-23`.
3. Never rely on `node:fs` for durability; for outbound SMTP on Workers, route strictly
   through `core/adapters/mail/mail.workers.ts` (explicit hostname socket + TLS
   handling instead of `dns.resolve4`, since `workerd` `node:tls` support is partial).
4. `pg` is supported through Hyperdrive; `node:crypto`, `node:path`,
   `node:buffer`, `node:process`, `node:stream`, `node:net` are native.

### 4.1 Python Workers & Portable Vedic PDF Boundary

1. Cloudflare Python Workers (`python_workers` flag + Pyodide WebAssembly,
   `workers.asgi`) executes in a **128 MB RAM** isolate without `uvicorn`,
   `threading`, `multiprocessing`, persistent local disk, or native Linux C
   libraries (`Cairo`, `Pango`, `GdkPixbuf`). Consequently, `WeasyPrint` and
   `/usr/share/fonts/*.ttf` paths in `backend/services/heavy-worker` are
   **VPS/Linux-only** and cannot run unchanged inside Cloudflare Workers.
2. **Design Law:** All primary Vedic computational astronomy, grammar/chandas
   parsing, Samkhya/Nyaya models, and Devanagari HTML+SVG report templates stay
   **100% pure TypeScript** inside `core-api`, portable across both Workers
   and `node-vps`.
3. Server-side binary PDF rendering stays behind a single PDF/report adapter:
   client/mobile print-to-PDF or Cloudflare Browser Rendering while on
   Cloudflare, switching cleanly by configuration to local Chromium / Python
   `WeasyPrint` when VPS mode is active.

### 4.2 Pure Standard Next.js Frontends (`@opennextjs/cloudflare` <-> VPS)

1. Next.js applications under `frontend/apps/*` stay **100% standard Next.js**.
2. Never import Cloudflare-specific runtime APIs directly inside React components
   or route handlers unless cleanly isolated in a server adapter.
3. `@opennextjs/cloudflare` is attached only at CI deploy time
   (`deploy-frontend.yml`); production frontends run on Cloudflare Workers, not
   on the VPS.

## 5. Portability gate (the actual guarantee)

CI must build **both** targets on every PR:

```
npm run build:node      # tsc + tsx entry check
npm run build:worker    # wrangler deploy --dry-run
```

1. Both green = the code is portable. One red = it is not, and the PR does not merge.
2. **Zero-code-change test.** A future host move may touch exactly three things
   and nothing else: the `PLATFORM` env value, the connection/config values
   (database URL, storage mount, SMTP endpoint) and DNS. `RUNTIME` stays
   `node-vps`. No file is edited, no PR is opened, no commit is made. If a move
   needs even one line of application code, this rule is violated and the
   Director must approve it in writing first.
3. Selection is explicit and read **once**, in the entry point:

   ```
   RUNTIME=node-vps  -> server.ts   -> adapters/*.node.ts   (production, VPS)
   RUNTIME=workers   -> worker.ts   -> adapters/*.workers.ts (retired, emergency only)
   ```

   Both entries and both adapter sets always exist in `main`. The Workers build
   is kept green so the dormant path never rots, not because it is deployed.
4. Exactly **one** production code path (`node-vps`), currently serving
   production from the VPS. The code stays portable. ~~No second host is
   deployed today.~~ **Superseded 2027-01-02:** Cloud Run runs the same code as
   a deployed, tested, non-production-traffic instance (Rule 05 §2.2); only one
   host is the active production writer at a time. No third
   application, no second provider, no forked backend. Two implementations of
   the same adapter is the maximum the team can test.
5. Any PR that breaks one of the two builds must say so in its description and
   name the owner who accepted the loss of portability.

## 6. What stays on the VPS (superseded 2027-01-02: no longer "forever")

> **Amended 2027-01-02 (Director, managed-first target; Rule 05 §2.2, wording
> adapted from PR #960):** the list below is the current VPS dependency
> boundary, not a permanent requirement. Each item stays until it has a
> verified managed replacement or a recorded Director deferral, and the VPS is
> retired only under Rule 05 §2.2 item 4. Native WeasyPrint heavy-worker
> tasks (port 8000, Rule 03 §0) belong on this list as well.

The API container on the VPS does not run these, so the VPS cannot be shut
down until they are handled:

1. LiveKit / coturn media (WebRTC).
2. The Caddy hosting panel (`sudo`, certificate files, Caddyfile apply).
3. `pg_dump`-based off-site backup scripts for Neon (Neon PITR is the first line of recovery).

These must be reachable from the API as **plain HTTP services**, never as
in-process code, so that the API itself stays portable.

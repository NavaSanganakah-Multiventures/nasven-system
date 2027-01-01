# Rule 18 — Dual Runtime & Portability (दोहरा रनटाइम, एक कोड)

> **Status:** **PARTIAL** — `worker.ts`, `server.ts`, and four adapters (`db`, `mail`,
> `scheduler`, `storage`) exist; a `secrets` adapter and a single centralized
> runtime selector (`core/runtime/index.ts`, consolidating adapter checks across
> `env.ts`, `core/runtime/bindings.ts`, and each adapter `index.ts`) remain **PLANNED**.
>
> **Current production baseline (08-12-2026):** `node-vps` is the production runtime. It runs
> on the VPS as a Docker Compose stack via the same `server.ts`; the database is
> external Neon (`DATABASE_URL`). Cloud Run is not used in production; a
> separately approved staging-only Core evaluation is PLANNED (Rule 05 §2.2).
> **Target (01-01-2027):** managed hosting and complete VPS retirement under
> Rule 05 §2.3, starting with request-based Core API on Cloud Run. The Node
> runtime name is compatibility metadata, not a requirement for a VPS host. The `workers` runtime is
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

Selection happens once at the adapter boundary from `RUNTIME`
(`workers` | `node-vps`) and explicit infrastructure settings. For the planned
Cloud Run staging path, only after #956 is implemented and verified, the
`node-vps` runtime with `PLATFORM=cloud-run` selects the externally driven
scheduler instead of the interval adapter. The `STORAGE_DRIVER=r2` selector
remains separate. **Never** branch on runtime or host inside a controller,
service or route.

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
   RUNTIME=node-vps  -> server.ts   -> node-compatible adapters (current VPS)
   # Planned after #956 gate: PLATFORM=cloud-run selects external scheduler;
   # STORAGE_DRIVER=r2 selects durable storage. RUNTIME remains node-vps.
   RUNTIME=workers   -> worker.ts   -> adapters/*.workers.ts (retired, emergency only)
   ```

   Both entries and both adapter sets always exist in `main`. The Workers build
   is kept green so the dormant path never rots, not because it is deployed.
4. Exactly **one** production code path (`node-vps`), currently running on the VPS;
   after the approved managed cutover it runs on the validated managed host. The
   code stays portable, but no second production host is deployed today. A
   private staging-only evaluation under Rule 05 §2.2 is not a second
   production. No third application, no forked backend. Two implementations of
   the same adapter is the maximum the team can test.
5. Any PR that breaks one of the two builds must say so in its description and
   name the owner who accepted the loss of portability.

## 6. Current VPS dependencies and managed migration boundary

The API container on the VPS does not run these. During migration they
remain available until individually verified managed replacements or an
explicit decision to defer the functionality:

1. LiveKit / coturn media (WebRTC).
2. The Caddy hosting panel (`sudo`, certificate files, Caddyfile apply).
3. `pg_dump`-based off-site backup scripts for Neon (Neon PITR is the first line of recovery).
4. Native Linux WeasyPrint heavy-worker report/PDF tasks (managed Linux worker
   or explicitly deferred nonessential functionality with tested report continuity).

This is a starting inventory, not an exhaustive retirement checklist. Before
termination, verify every retained or replaced dependency against Rule 05 §2.3.
For any explicitly deferred nonessential function, record Director approval,
prove no remaining VPS traffic/jobs or data dependency, and verify continuity
of all required customer flows (including reports). No undocumented deferral.

These must remain outside the portable API through authenticated service
boundaries, never as host-specific in-process code. The target in #953 is
complete VPS retirement, including managed media or deferral. No shutdown
is permitted until all dependencies have been verified or closed out by the
approved deferral procedure above, recovery gates pass and the Director
explicitly approves final retirement. Rule 05 §2.2 permits only
an isolated Core API staging evaluation; it does not change production.

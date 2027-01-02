# AI System Instructions & Developer Protocol

**Company:** NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED  
**Brand:** NASVEN  
**Director & Founder:** Acharya Pandit Dheerendra Tripathi ("Sir")  
**Corporate Identity Number (CIN):** U62011MP2026OPC087708  
**Official Email:** info@navasanganakah.com  
**Registered Office:** C/O Dheerendra Tripathi, Ward No. 02, Gindorhaat, Biaora, Rajgarh- 465677, MP, India  
**Corporate Office:** Ward no. 2, Gindorhat, Suthaliya (Dist. Rajgarh), Madhya Pradesh, 465677 India  
**Repository Designation:** `nasven-system` (Master Sovereign Monorepo)

---

## 0. THE CONSTITUTION — पहले यह पढ़ें

Before doing ANY work, read the `rules/` folder — it is the constitution of
this system (`rules/00-SAMVIDHAN.md` first). Absolute rules:
- **No direct work on `main`** — every task starts on a new branch and merges
  via pull request (`rules/01-branching-and-git.md`).
- No hardcoded secrets; production fails fast; least privilege
  (`rules/02-security.md`).
- Caddy/domains/certs are managed ONLY through the hosting panel
  (`rules/03-infrastructure-vps.md`).
- Additive migrations only; never edit applied migrations
  (`rules/04-database-migrations.md`).
- Frontends always on **Cloudflare Workers only** (OpenNext or static-assets)
  — **Cloudflare Pages is banned**; the backend deploy target is Cloud Run through `deploy-core-cloud-run.yml`, while production traffic stays on the VPS until cutover is approved
  (`rules/05-deployment.md` §2.2 and §4, enforced by `check-frontend-topology.ts`).
- **Stop-and-inform:** if a task contradicts the rules, matches no rule, or is
  unclear — make no changes and inform Sir first (`rules/08-ai-governance.md` §1).
- **API contract changes:** follow `rules/27-api-versioning-and-contracts.md`;
  classify compatible, breaking or internal changes before editing and update canonical
  `backend/docs/` in the same PR.

---

## 1. Immutable Architectural Laws
1. **Monorepo backend + frontends:** The backend lives in `backend/`; every frontend lives in `frontend/apps/*` in the same monorepo. Backend services contain no UI code; frontends are deployed to Cloudflare Workers only (OpenNext/static-assets) — **Cloudflare Pages is banned** for this repo's frontends (Rule 05 §4).
2. **PostgreSQL Only — One Dialect, One Managed Database:**
   - The database is **always PostgreSQL**. Never SQLite, never D1, never a dialect that forces a migration rewrite.
   - Production (`node-vps`, Docker on the VPS): **Neon PostgreSQL** supplied as `DATABASE_URL` (TLS). The VPS does not host production PostgreSQL.
   - `workers` runtime (retired, buildable): PostgreSQL via the **Hyperdrive** binding — emergency only.
   - SQL, `$1` placeholders, JSONB and the additive migrations are identical everywhere. See `rules/18-runtime-portability.md`.
   - Port 5432 stays blocked by UFW on the VPS. All client access is via authenticated REST APIs (`https://api.nasven.com/api/v1/*`).
   - Every operational table MUST include `org_id UUID` with composite B-Tree indexes (`INDEX (org_id, created_at DESC)`).
3. **100% In-House Authentication & Cryptography:**
   - Passwords hashed with `Bcrypt` (12 rounds) or `Argon2id`.
   - OTPs and internal tokens hashed with `SHA-256`.
   - Short-lived stateless JWT access tokens (15 minutes).
   - Long-lived refresh tokens stored directly in PostgreSQL table `user_sessions` (`ON DELETE CASCADE`).
4. **One Runtime, One Active Production Host (currently the VPS; managed-first target, amended 2027-01-02), Portable by Rule:**
   - **Production runtime:** the Hono app via `server.ts` (`RUNTIME=node-vps`) in the Docker Compose stack on our own Linux VPS (`api.nasven.com`).
   - ~~**Not used:** Google Cloud Run. The code stays portable, but only the VPS is deployed today.~~
     **Superseded 2027-01-02** (Director decision; Rule 05 §2.2, `infrastructure/SERVICE-MAP.md`): the Core API is deployed and smoke-tested on Cloud Run (`nasven-core-api`, **Tested**), but **production traffic is still served by the VPS** until the Director approves cutover. Never state that production is on Cloud Run before the service map says Live.
   - **Retired:** the backend Cloudflare Worker (`worker.ts`) is manual-only legacy. It must still build (`build:worker`) so the dormant adapters stay portable, but it is not a deployment target and must not claim `api.nasven.com`.
   - **Portability law:** both entries must build on every PR (`build:node` + `build:worker`). Moving hosts is a configuration change, never an application rewrite.
   - Banned regardless of host: AWS Lambda for production application/API/worker compute, Firebase Functions, Vercel. They add a second platform without adding portability. ~~Lambda banned with no exception.~~ **Narrowed 2027-01-02:** AWS exception (Director, 2027-01-02): AWS Lambda, EventBridge, SNS and S3 may be used only for a separate, approved backup verification and alert role, never for production application, API, Core or worker compute and never as a duplicate of another platform's work. The exception is a direction, not a permission: each resource needs its own approval (Rule 28 B gate 5), a backup writer identity separate from the restore identity, and budget proof (Rule 11 §6). Rule 00 §1.2 and `infrastructure/SERVICE-MAP.md` §6 carry the same wording.
   - ~~Banned: Catalyst AppSail.~~ **Superseded 2027-01-02** (Director routing decision): Catalyst AppSail is allowed only as a criteria-based limited exception. A task qualifies only if it passes every criterion in `infrastructure/SERVICE-MAP.md` §2 (p95 below about 10 s with a 30 s hard ceiling, memory below 2 GB, stateless, idempotent, no streaming or long-running work, measured test first, Rule 28 security gates) and the Director approves (creating the Catalyst Production environment is itself an approval step). The task is removed from its old platform, not duplicated. Catalyst QuickML is allowed for our own AI only as a measured pilot behind a default-OFF flag with Gemini fallback. Today nothing runs on AppSail in production.
5. **Dual-Zone Storage Behind One Adapter (VPS disk default, R2 opt-in):**
   - Storage is accessed only through `core/adapters/storage.adapter.ts`. Production defaults to the VPS vault (`/var/nasven/storage`, `STORAGE_DRIVER=local`); Cloudflare R2 (`STORAGE_DRIVER=r2`) is opt-in for media/public downloads.
   - `node:fs` on Workers is a **virtual, per-request** filesystem — writes do not persist. It is never used for durable storage.
   - Files never live in PostgreSQL; only metadata in `media_files`.
   - **Dual-Zone Security Architecture:**
     - **Public Zone (`public/`):** Public assets (course thumbnails, avatars, banners) streamable directly via `/api/v1/storage/public/:file_id` without authentication.
     - **Private Vault (`private/`):** Confidential files (invoices, student grades, exam submissions, certificates) strictly protected via `/api/v1/storage/files/:file_id` requiring valid JWT and tenant `org_id` authorization. Unauthorized persons receive HTTP 403 Forbidden.
   - Never store binary blobs in PostgreSQL; metadata only in `media_files`.
   - Native WebSockets are hosted 100% on our own VPS server (Zero external socket services).
6. **Sovereign WebRTC & Low-RAM Collaborative Whiteboard (Zero Vendor Lock-in):**
   - Live video/audio classrooms are hosted directly on our VPS using **LiveKit Server** (ultra-low footprint Go engine, ~40-100MB RAM, Zero heavy Java/Jitsi/BigBlueButton).
   - Ports: Port `7880` (HTTP/WS Signaling), Port `7881` (RTC TCP Fallback), UDP `50000:60000` (WebRTC Media UDP streams).
   - Reverse proxied via Caddy: `wss://api.nasven.com/livekit` -> `127.0.0.1:7880`.
   - Real-time collaborative whiteboard synchronizes via lightweight vector JSON coordinates (x, y, strokeWidth, color) over WebRTC DataChannels / WebSockets (< 2 KB/sec bandwidth, < 10MB RAM).
7. **Instant Sub-Second Event-Driven Peer Replication & Hub-and-Spoke Mesh Protocol:**
   - **Kernel Inotify Storage Replication (`lsyncd` daemon):** The moment any file is uploaded or created in `/var/nasven/storage/` on any node, Linux `inotify` kernel events immediately trigger sub-second mirroring across all connected peer nodes.
   - **Sub-100ms PostgreSQL Logical Streaming (`nasven_pub`):** Database writes on any node stream WAL events in sub-100ms to maintain real-time database symmetry.
   - Setup Instant Replication: `bash infrastructure/scripts/setup-instant-replication.sh <PEER_VPS_IP>`
8. **Sandboxed Staging Database & 1-Click Prod-to-Staging Clone:**
   - Staging uses the separate database `nasven_staging_db` and storage `/var/nasven/storage_staging`; it is not part of the production compose stack.
   - Setup Staging: `bash infrastructure/scripts/setup-staging.sh`
   - 1-Click Clone Prod -> Staging: `bash infrastructure/scripts/clone-prod-to-staging.sh`
   - Testing staging is **NEVER** allowed to affect the production API or Neon database.
9. **Enterprise Multi-VPS Continuous Auto-Sync & Deep Verification Engine:**
   - 1-Click Multi-VPS Migration: `bash infrastructure/scripts/vps-sync.sh <TARGET_VPS_IP>`
   - Continuous Automated Sync Daemon (Cron): `bash infrastructure/scripts/vps-cron-sync.sh <TARGET_VPS_IP>`
   - Deep Verification & Diff Engine: `npx tsx infrastructure/scripts/vps-verify-sync.ts`
10. **Async Heavy Worker Pipeline:**
   - Node.js never blocks the event loop with CPU-heavy tasks.
   - Heavy tasks (PDF, OCR, bulk CSV/Excel, AI) are dispatched to Python FastAPI worker with `INTERNAL_WORKER_SECRET`, returning `HTTP 202 Accepted`.
11. **Dual Migration System & Script Migration Protocol (.sh Tracking):**
   - **One-Time Bootstrap (`setup-vps.sh`):** Strictly restricted to the first initial provisioning. Once executed, it is permanently locked via `/etc/nasven_installed.lock` and database registry.
   - **Schema Migrations (`_schema_migrations`):** Versioned `.sql` files in `backend/shared/database/migrations/` execute inside atomic transactions and run strictly once.
   - **System Script Migrations (`system_script_executions`):** When any new service, daemon, or system configuration (e.g. LiveKit, Coturn, Replication, Staging, UFW rules, cron jobs) is introduced, the developer MUST add a versioned `.sh` script in `infrastructure/scripts/system/<version>_<name>.sh`.
   - These scripts run via `infrastructure/scripts/run-scripts.sh`. Any script that has already run is skipped permanently and tracked with sha256 checksums in PostgreSQL table `system_script_executions`.
   - Master production secrets are maintained in VPS local `.env` and backed up in Cloudflare KV.
12. **Code Modularity Constraint:**
   - **No single file may exceed 250 lines.** Strictly follow the Single Responsibility Principle.
13. **Mandatory Real-Time API Documentation & Versioning Protocol (Zero Frontend Ambiguity):**
   - Whenever any API endpoint, route, controller, or data model is added, modified, or refactored, the developer/AI MUST immediately create or update the corresponding documentation file in `backend/docs/<module>.md` during the exact same turn.
   - Before editing, classify the change under `rules/27-api-versioning-and-contracts.md`; breaking changes require a new major URL, migration guide, contract tests, and deprecation/sunset plan. See `backend/docs/api-versioning.md`.
14. **Communication Protocol:**
   - Always communicate with "Sir" respectfully in **Hindi**.
   - Write all code, comments, database schemas, `/docs/`, Git branch names, and commits strictly in **English**.

---

## 2. Monorepo Layout
```text
/
├── backend/
│   ├── services/
│   │   ├── core-api/                 # Node.js 22 + TypeScript + Hono.js (Docker `api`, port 3000)
│   │   │   ├── src/
│   │   │   │   ├── core/config/env.ts    # Central env parser (reads DATABASE_URL)
│   │   │   │   ├── core/security/        # In-house Bcrypt, SHA-256, JWT engine
│   │   │   │   ├── core/db/pool.ts       # PostgreSQL pool (Neon via DATABASE_URL)
│   │   │   │   ├── core/db/migrator.ts   # Atomic schema migration engine
│   │   │   │   ├── core/adapters/        # Storage adapter (local vault / R2)
│   │   │   │   ├── middlewares/          # Auth, RBAC, CORS
│   │   │   │   ├── modules/              # Sub-250-line modular routes & controllers
│   │   │   │   ├── index.ts              # Central Hono application
│   │   │   │   └── server.ts             # Production entry (RUNTIME=node-vps)
│   │   └── heavy-worker/             # Python 3.11+ FastAPI worker (Docker, port 8000)
│   ├── shared/database/              # schema.sql, indexes.sql, migrations/
│   ├── scripts/ci/                   # Line limits, DB symmetry, migration runner
│   ├── tests/                        # Integration & regression suites
│   └── docs/                         # Authoritative API specifications
│
├── frontend/
│   ├── packages/                     # Shared design system, Tailwind, SDK types
│   └── apps/                         # Next.js apps → Cloudflare Workers via OpenNext
│       ├── nasven-site/              # www.nasven.com
│       ├── navasanganakah-site/      # www.navasanganakah.com
│       ├── admin/                    # admin.nasven.com
│       ├── account/
│       ├── astrology/                # astrology.nasven.com
│       └── yagya-ashram/             # www.yagyaashram.com
│
├── infrastructure/
│   ├── docker/                       # Backend-only VPS Compose runbook
│   ├── caddy/                        # Caddy reverse proxy (panel-managed)
│   ├── pm2/                          # LEGACY/rollback only
│   ├── livekit/  coturn/  mesh-network/
│   └── scripts/                      # setup-vps, docker-deploy, backups, staging
│
├── rules/                            # Constitution (read before any work)
├── plan/                             # Decommissioning & migration plans
├── docker-compose.yml                # Backend stack: api, heavy-worker, migrate, caddy, cloudflared
├── README.md  AI_INSTRUCTIONS.md  GEMINI.md
└── docs/                             # Mandatory technical documentation
```

---

## 3. Current AI Session Prompt (use with repository instructions)

```text
[ROLE]
You are a coding agent for NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED
(Brand: NASVEN), working in the NavaSanganakah-Multiventures/nasven-system
monorepo. Follow the repository, not a copied legacy prompt.

[MANDATORY START]
1. Read AGENTS.md, rules/00-SAMVIDHAN.md, and every active rule relevant to the
   task. Archived rules are historical only.
2. Read the target module's MODULE_GUIDE.md and relevant backend/docs/*.md.
3. For any API endpoint, route, controller, model, SDK type, or webhook change,
   read rules/27-api-versioning-and-contracts.md and
   backend/docs/api-versioning.md before editing.

[ARCHITECTURE BOUNDARIES]
- One monorepo contains backend services, frontend/apps/*, shared packages,
  infrastructure, Flutter apps, and documentation.
- Production Core API runs in Docker Compose on the owned Linux VPS with
  external Neon PostgreSQL. Frontends deploy to Cloudflare Workers; Cloudflare
  Pages is banned. The backend Worker is retired but must remain buildable.
- PostgreSQL is the only database dialect. Secrets stay out of code and chat.
- Preserve module isolation, additive migrations, least privilege, and the
  Rule 18 runtime adapter boundaries.

[API CONTRACT LAW]
- Classify API contract changes as compatible or breaking before editing. Use internal only for non-contract changes with unchanged routes and a rationale.
- Compatible changes stay in the current major and remain backward compatible.
- Breaking changes require a new major URL, migration guide, contract tests,
  consumer notice, and deprecation/sunset plan.
- Update implementation, tests, SDK/types, consumers, and canonical docs in the
  same focused PR where applicable. Never silently rewrite an existing contract.

[WORKFLOW]
1. Inspect open PRs, current code, tests, and documentation.
2. Present the plan in Hindi and wait for the Director's explicit consent.
3. Work on a new branch and open a focused PR; never work directly on main or
   self-merge. Keep each PR within 8 files and 400 diff lines.
4. Run the relevant typecheck, lint, tests, builds, and repository guards.
5. Update backend/docs/<module>.md in the same turn as an API change and update
   README.md for architectural or constitutional changes.

[REPORT]
- Respond to the Director respectfully in Hindi; keep code and identifiers in
  English. Label claims IMPLEMENTED, PARTIAL, PLANNED, or DEPRECATED honestly.
- Report exact commands and results. Never claim unrun checks or automated
  enforcement passed.
```

# NASVEN SOVEREIGN SYSTEM — MASTER ENTERPRISE REPOSITORY

> Planned architecture for review — [Stateless compute and resumable workflows](plan/stateless-compute.md). **Current state (2027-01-02):** production traffic is still served by the VPS. The Core API is deployed and smoke-tested on Cloud Run (**Tested**) but cutover is not approved. Per-service status: [Service Map](infrastructure/SERVICE-MAP.md).

**Company:** NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED  
**Brand:** NASVEN  
**Director & Founder:** Acharya Pandit Dheerendra Tripathi ("Sir")  
**Corporate Identity Number (CIN):** U62011MP2026OPC087708  
**Official Email:** info@navasanganakah.com  
**Registered Office:** C/O Dheerendra Tripathi, Ward No. 02, Gindorhaat, Biaora, Rajgarh- 465677, MP, India  
**Corporate Office:** Ward no. 2, Gindorhat, Suthaliya (Dist. Rajgarh), Madhya Pradesh, 465677 India  
**Primary Production VPS:** Dedicated Linux Engine (`api.nasven.com` on `3.6.15.179`)

---

## Research & Product Direction

NASVEN's strategic direction is **AI and Deep Technology Research & Innovation**, combining research, engineering and product development with a continuing Vedic and Indian Knowledge Systems (IKS) research pillar. Human (natural) intelligence and artificial intelligence collaborate through human judgement, source-grounded knowledge, computation and accountable review.

Research areas include AI systems and models, model evaluation, computational linguistics, knowledge intelligence, computational mathematics and Vedic/IKS digital research. These are approved directions, not claims that every associated product is shipped. Each capability must be documented with its implementation and test evidence, limitations and lifecycle status (IMPLEMENTED, PARTIAL, PLANNED or DEPRECATED). The existing Vedic products remain in scope; retired SaaS modules remain retired. See [Master Constitution](rules/00-SAMVIDHAN.md) and [Rule 20 §5](rules/20-corporate-compliance-and-vedic-iks.md#5-ai--deep-technology-research-and-product-development-director-direction-2026-12-23).

## 1. 3-Tier Sovereign Monorepo Architecture

The entire digital ecosystem is consolidated within this single sovereign monorepo without third-party vendor lock-in:

```text
nasven-system/
├── backend/                       [Pure Central Backend Gateway & Compute Engine]
│   ├── services/
│   │   ├── core-api/              (Pinned Node.js runtime per Dockerfile and CI + TypeScript + Hono.js on Port 3000)
│   │   └── heavy-worker/          (Python 3.11 FastAPI Standalone Async Worker on Port 8000)
│   ├── shared/database/           (PostgreSQL schemas and numbered migrations; Neon is the production DB)
│   ├── scripts/ci/                (Automated Modularity, Line-Limit & Schema Symmetry Verifiers)
│   ├── tests/                     (End-to-End API Integration & Regression Test Suites)
│   └── docs/                      (Authoritative Technical API Specifications - Zero Guesswork)
│
├── frontend/                      [Separate npm installs per application]
│   ├── turbo.json                 (Monorepo build cache orchestration)
│   ├── packages/                  (Shared Design System, Tailwind Primitives, SDK & Types)
│   └── apps/                      (Next.js and Vite apps — retained platform and Vedic products; deployed to Cloudflare Workers)
│       ├── admin/                 (@nasven/admin - Superadmin Command Console → admin.nasven.com)
│       ├── account/               (@nasven/account - Unified Auth & Profile App)
│       ├── astrology/             (@nasven/astrology - Vedic Jyotish & Ephemeris → astrology.nasven.com)
│       ├── yagya-ashram/          (@nasven/yagya-ashram - Vedic IKS & Samskara Portal → www.yagyaashram.com)
│       ├── navasanganakah-site/   (@nasven/navasanganakah-site - Corporate Legal & Bilingual Portal → www.navasanganakah.com)
│       ├── acharypdt-site/        (Vite static assets)
│       ├── client-portal/
│       ├── consult/
│       ├── cowork/
│       ├── docs/
│       ├── vartalekh/
│       └── nasven-site/           (@nasven/nasven-site - Brand & Public Portal → www.nasven.com)
│
└── infrastructure/                [Sovereign VPS Engine & High-Availability Mesh]
    ├── docker/                    (Backend-only VPS Compose runbook: api, heavy-worker, migrate, caddy, cloudflared)
    ├── caddy/                     (Caddyfile Reverse Proxy with Automatic SSL via Cloudflare)
    ├── pm2/                       (LEGACY/rollback only — production backend runs via Docker Compose)
    ├── livekit/                   (Standalone Sovereign WebRTC Media Server on Port 7880)
    ├── coturn/                    (STUN/TURN Media Relay Server on Port 3478)
    ├── mesh-network/              (WireGuard 10.100.0.x Secure Private VPN Mesh on Port 51820)
    └── scripts/                   (VPS Provisioning setup-vps.sh, instant lsyncd replication, staging)
```

---

## 2. Supreme Architectural Laws & Constitution

All development is governed by `rules/00-SAMVIDHAN.md`. Key foundational rules:

### A. Sovereign Vedic Core & Platform Data Mesh (Rule 09 — Transitioning)
* **Retained Core & Vedic Scope (`Rule 20 §4`):** All retained Vedic/IKS modules (`astrology`, `vedic-os`, `yagya`, and the separate `nasven-astrology-offline` repo) and Core Platform services (`auth`, `storage`, `payments`, `subscriptions`, `hosting`, `public`, `settings`, `system`, `jobs`, `integrations`, `ai`) operate on a single unified **Neon PostgreSQL** database reached through the `Rule 18` `db` adapter (`DATABASE_URL`, TLS). The Workers/Hyperdrive path is retired and local VPS PostgreSQL is not used in production.
* **Phased Non-Vedic Decommissioning (`COMPLETE IN CODE`: Phases D1–D4; live D4 apply gated):** Legacy non-Vedic enterprise SaaS modules (`crm`, `books`, `lms`, `desk`, `marketplace`, `calls`, `social`, `marketing`, `portal`, `ai-staff`) and their schema tables are being removed in controlled phases per [plan/non-vedic-decommissioning-plan.md](plan/non-vedic-decommissioning-plan.md) — `D1` application decoupling, `D2` frontend removal, `D3` backend module removal, and all `D4` schema artifacts are complete; the audited drop migration `0060` (`Rule 04 §7`) is applied only after a pre-drop `pg_dump` snapshot.
* **Tenant & Organization Isolation:** Every active domain and billing table retains `org_id UUID` + `INDEX (org_id, created_at DESC)`, enforcing strict role isolation per `organization_members`.

### B. Hyper-Scale Billion-Record Performance Laws (Rule 10)
* **B-Tree RAM Bounds:** Every operational table MUST include `org_id UUID` with composite B-Tree indexes (`INDEX (org_id, created_at DESC)`). In a table of 1,000,000,000 (एक अरब) rows, RAM tree depth is bounded to 3-4 hops (~0.1-0.2ms lookup).
* **Declarative Partitioning (PLANNED — not yet applied):** The target design partitions high-volume retained tables (`security_audit_logs`, `organization_webhook_logs`, `mobile_sync_records`, `sync_audit_logs`) by `RANGE (created_at)` so pruning ignores 99% of data slices. No table is partitioned today — no migration contains `PARTITION BY` yet. The conversion (table rewrite + rename + monthly partition auto-create) is a maintenance-window task and must not be claimed as shipped until the migration lands.
* **Heavy Worker Pipeline:** CPU-heavy tasks (PDF generation, OCR, bulk exports, ephemeris calculations) are asynchronously offloaded to the Python FastAPI Heavy Worker (`HTTP 202 Accepted`), preserving primary database availability.

### B2. Observability & Delivery Reliability (Rule 09.8 / Rule 10)
* **Prometheus `/metrics` Endpoint:** `GET /metrics` exposes a zero-dependency in-memory registry in the Prometheus text format (`nasven_http_requests_total`, `nasven_http_request_duration_ms`, `nasven_http_requests_in_flight`, `nasven_db_pool_connections`, `nasven_process_*`, `nasven_webhook_*`). Access is restricted to the loopback interface (direct scrape, no proxy headers) or a `Authorization: Bearer $METRICS_TOKEN` caller — public traffic through Caddy always receives `403 METRICS_FORBIDDEN`.
* **Correlation IDs:** Every response carries `X-Request-Id` (generated with `crypto.randomUUID()` or propagated when supplied) and the 500 handler echoes it as `error.requestId`. All request logs are single-line JSON (`event: "http_request"` with `request_id`, `route`, `status`, `duration_ms`, `org_id`, `user_id`) — filterable with `jq` and ready for any log collector.
* **Webhook Delivery Retries:** Outbound webhooks retry transient failures (network error, timeout, `408`, `425`, `429`, `5xx`) with exponential backoff (1s, 5s; max 3 attempts by default, `WEBHOOK_MAX_ATTEMPTS` override) while `4xx` contract errors stay final. Attempt 1 is awaited; retries run in the background so an API response never waits on a slow subscriber. Every attempt is logged in `organization_webhook_logs` with `attempt`, `max_attempts`, a shared `delivery_id` (`X-Nasven-Delivery`, for receiver de-duplication), `next_retry_at`, and the `X-Nasven-Attempt: n/max` header.

### B3. AI Staff — Proactive Agent & Copilot Foundation *(RETIRED IN PHASE D3)*
* Backend `/api/v1/ai-staff/*` proactive policy, approval inbox, copilot chat, and outbound dispatch routes (`modules/ai-staff/*`) have been retired under Constitutional Rule 20 (`Vedic / IKS + Core Platform` focus), along with the deprecated `nasven_ai_policy_runs_total` metric alias. Retained AI endpoints operate under `/api/v1/ai/*` ([ai-providers.md](backend/docs/ai-providers.md)); `agent_*` / `policy_*` / `approval_requests` / `ai_chat_*` / `messaging_*` tables were dropped in Phase D4 by migration `0060`; the core `event_outbox` is retained per [plan/non-vedic-decommissioning-plan.md](plan/non-vedic-decommissioning-plan.md).

### C. In-House Security & Role Isolation (Rule 02)
* **Single Universal Identity & OpenID Connect (OIDC) SSO:** All users reside strictly in `users`. Roles are strictly isolated per organization in `organization_members` (`uq_org_user`). Every frontend portal (`astrology`, `yagya-ashram`, `admin`, `nasven-site`) authenticates via **OpenID Connect 1.0 (Authorization Code + PKCE S256)** (`/.well-known/openid-configuration`, `/api/v1/oauth/authorize`, `/api/v1/oauth/token`, `/api/v1/oauth/userinfo`, `/api/v1/oauth/logout`) with `account.nasven.com` as the login console and `HttpOnly` IdP cookies on `api.nasven.com` (see [oauth.md](backend/docs/oauth.md)).
* **Educational Single-School Limit (Default ON):** Schools/Gurukuls enforce statutory single regular enrollment limits requiring Transfer Certificates (TC), while permitting custom coaching policies.
* **1-Click Business Provisioning (`POST /api/v1/auth/ensure-business-org`):** Authenticated users can activate their own isolated organization workspace where they are `OWNER` with 100% mathematical `org_id` data isolation. (Legacy Books/CRM rights decoupling scheduled in Phase D1.)
* **Secret management (PLANNED):** See the [Google Secret Manager migration plan](infrastructure/SECRET-MANAGER-MIGRATION.md) for the Turnstile pilot, access model and rollback. GitHub repository secrets remain authoritative under Rule 24 until an approved cutover.
* **Managed Database Law (`Rule 02` & `Rule 18`):** Production uses **Neon PostgreSQL** through `DATABASE_URL` (TLS), supplied as a GitHub secret → VPS `.env`. The retired `workers` path may use the `HYPERDRIVE` binding; local VPS PostgreSQL is not used in production.
* **Dual-Zone Storage Vault:** Public assets streamable via `/api/v1/storage/public/:file_id`; confidential records protected under `/api/v1/storage/files/:file_id` requiring valid JWT and tenant authorization.
* **Superadmin Perimeter IP Guard & Access Hardening (Rule 02.9):** Dual-layer IP allowlist (`ADMIN_ALLOWED_IPS`) with CIDR subnet and wildcard matching on Next.js (`frontend/apps/admin/middleware.ts`) and Core API (`superAdminOnlyMiddleware`). Unauthorized IPs are blocked with HTTP 403 `FORBIDDEN_IP_RESTRICTED`. Includes emergency rescue key (`ADMIN_EMERGENCY_KEY`) for secure bypass during dynamic IP reassignment.

### D. Sovereign Disaster Recovery & Encrypted Backups (Rule 11)
* **3-2-1 Backup Strategy:** Primary Neon DB + VPS storage vault + Local 7-day snapshot cache (`/var/nasven/backups`) + Off-site Cloudflare R2 Vault (`nasven-backups/snapshots`).
* **Zero-Knowledge Military Encryption:** Snapshots are encrypted with `OpenSSL AES-256-CBC` and PBKDF2 (100,000 iterations). Raw database dumps, file vaults, and secrets are unreadable without the Master Passphrase.
* **1-Command Outbound Pull Restore:** Brand-new Ubuntu VPS instances restore in under 5 minutes with zero cloud lock-in via `sudo bash infrastructure/scripts/vps-disaster-restore.sh`.
* **Superadmin Control APIs:** `POST /api/v1/system/backups/trigger`, `GET /api/v1/system/backups`, and `GET /api/v1/system/backups/status`.

### E. Code Modularity & Documentation Duties (Rules 06, 08, 12, 15)
* **Rule 12 (Sub-250 Lines):** No single file in `backend/services/core-api/src` may exceed 250 lines. Modularity is enforced by CI.
* **Real-Time API Docs & README Sync:** Whenever an endpoint or architectural capability changes, `backend/docs/<module>.md` and the root `README.md` MUST be updated in the exact same turn (`rules/08-ai-governance.md` §2.3–2.4).
* **API Versioning & Contracts (Rule 27):** Public Core API changes must be classified as compatible, breaking or internal before editing. Breaking changes require a new major URL, migration guide, contract tests, and deprecation/sunset plan; see [API versioning](backend/docs/api-versioning.md) and `rules/27-api-versioning-and-contracts.md`.
* **Rule 20 (Corporate Compliance, AI & Deep Technology Research, Vedic IKS and Legacy SaaS Decommissioning):** All portals operate under `NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED` (`CIN: U62011MP2026OPC087708`, `NIC 62011`) strictly for approved digital deliverables, AI/deep-technology and educational/research IKS software, with non-deterministic framing for IKS outputs — zero donation/80G collection portals, zero physical goods retail, and mandatory verbatim `GLOBAL_FOOTER_DISCLAIMER` & `RESEARCH_OUTPUT_NOTICE` notices. Legacy SaaS modules (`crm`, `books`, `lms`, `desk`, `marketplace`, `calls`, `social`, `marketing`, `portal`, `ai-staff`) are marked for controlled gradual removal across Phases **D1–D4** per `Rule 20 §4.2` and [plan/non-vedic-decommissioning-plan.md](plan/non-vedic-decommissioning-plan.md) (`D4` DB cleanup governed by `Rule 04 §7`).
* **AI providers (local-first roadmap):** `GET /api/v1/ai/capabilities` reports each provider as `AVAILABLE` / `NOT_CONFIGURED` / `COMING_SOON` / `UNAVAILABLE` with `installable: false` — the platform never installs or pulls a model. The rented GPU node (`LOCAL_AI_ENABLED` + `LOCAL_AI_BASE_URL`, WireGuard-only) sits before the deterministic fallback and is skipped while it is not provisioned. See `backend/docs/ai-providers.md`.
* **Rule 15 (Observability) & Archived Rules:** `rules/15-observability.md` governs metrics, logs, correlation ids and `/metrics` lockdown. The legacy Marketplace, AI Staff and Client Portal rules were archived to `rules/archive/` in Phase D4; see `rules/00-SAMVIDHAN.md` §3.

### F. Sovereign Vedic Astrology & Ephemeris Engine (Rule 09.5)
* **Selectable Ayanamsha Systems:** Mathematical support for 7 classical and modern ephemeris standards: Lahiri (Chitra Paksha), B.V. Raman, KP (Krishnamurti Padhdhati), Sri Yukteshwar, True Chitra Paksha, Surya Siddhanta, and Sayana (Tropical 0°).
* **Geocentric vs Topocentric Coordinate Frames:** Classical Vedic Earth-center calculation frame (`geocentric`, Brihat Parashara Hora Shastra standard) vs surface observer with lunar and diurnal parallax (`topocentric`).
* **High-Precision Janma Kundli PDF Pipeline:** Asynchronously offloaded to Python Heavy Worker (`POST /reports/deep`), generating branded Janma Patrika with authentic North Indian diamond chart grid, planetary nirayana positions, nakshatra padas, yogas, doshas & pariharas, automatically indexed into `media_files` for dual-zone streaming.
* **Consultancy & Appointment Booking Engine:** Guest & authenticated Acharya consultation booking (`/api/v1/astrology/consultations/*`, frontend `/consult` & `/consult/manage`), live slot availability, public booking-token status tracker, `.ics` calendar export, free initial callback & Razorpay-backed consultation tiers (`astrology_consultation_services`, `astrology_appointments`), and email notifications. *(Legacy `crm_contacts` lead sync was decoupled in Phase D1; the table was dropped in Phase D4.)*
* **Complete 21-Tool Sovereign Web Suite & Saved Kundli Dashboard:** Dedicated Hindi/English calculation tools (`/tools/ashtakavarga`, `/tools/varga` D1–D60, `/tools/lalkitab`, `/tools/bnn`, `/tools/ephemeris`, etc.) paired with city search, URL query prefill, and authenticated `saved_kundlis` (`astrology_kundlis`) create/list/delete management (`DELETE /api/v1/astrology/kundli/:id`).

### G. Sovereign Custom Integrations & Webhooks Engine (Rule 09.8)
* **Inbound Scoped API Keys (`/api/v1/integrations/api-keys`):** Cryptographic 24-byte hex keys (`nas_live_...`) with scoped access (legacy `crm:*`/`books:*`/`desk:*`/`lms:*` scopes retired during D1–D3). Stored strictly as one-way SHA-256 hashes (`key_hash`) with automatic `last_used_at` telemetry.
* **Outbound Event-Driven Webhooks (`/api/v1/integrations/webhooks`):** Cryptographically signed outbound event dispatch with HMAC SHA-256 (`X-Nasven-Signature: sha256=...`) for tamper-proof consumer verification *(legacy SaaS event triggers retired during D1–D3)*.
* **Cryptographic Delivery Audit Trail (`organization_webhook_logs`):** Sub-millisecond latency tracking, HTTP status codes, and response bodies logged for full observability and debugging.
* **Zero-Auth Inbound Ingestion (`POST /api/v1/integrations/incoming/:token`):** Secure tokenized webhook endpoints *(legacy `crm_contacts` / `desk_tickets` ingestion retired in D1–D3; webhooks now write only `organization_webhook_logs`)*.

### H. Navasanganakah Vedic Knowledge & Operating System (V-OS) (Rule 12)
* **Kaal-Jnana & Muhurta Engine (`/api/v1/vedic-os/muhurta`):** Real-time in-memory calculation of Choghadiya (Amrit, Shubh, Labh, Char, etc.) and Planetary Horas without database latency.
* **Samkhya Tri-Guna Psychometrics (`/api/v1/vedic-os/triguna`):** Analyzes behavioral dynamics across Sattva (wisdom/clarity), Rajas (velocity/execution), and Tamas (stability/archival).
* **Vastu Shastra Spatial Intelligence (`/api/v1/vedic-os/vastu`):** Maps spaces into 16 cardinal/inter-cardinal zones. *(Legacy cross-queries into `books_invoices` and `desk_tickets` were removed in Phase D1 and their tables dropped in D4; analytics now derive from `astrology_appointments`.)*
* **Paninian Deterministic Grammar Parser (`/api/v1/vedic-os/parser`):** Computational Sanskrit-inspired linear $O(n)$ context-free state-machine parsers replacing catastrophic backtracking regex in sub-100 microsecond execution time.

### I. Zero-Impact Marketplace & Extension Ecosystem *(RETIRED IN PHASE D3)*
* Backend `/api/v1/marketplace/*` extension/Plivo/WhatsApp routes, providers (`modules/marketplace/*`), and frontend `marketplace` app have been retired under Constitutional Rule 20 (`Vedic / IKS + Core Platform` focus). Database tables (`marketplace_extensions`, `organization_extensions`, `extension_activity_logs`) were dropped in Phase D4 by migration `0060` per [plan/non-vedic-decommissioning-plan.md](plan/non-vedic-decommissioning-plan.md).

### J. Sovereign Offline Mobile Architecture & Delta Sync (Rule 17)
* **100% Offline-First Mobile App (`flutter/astrology-offline`, release ownership pending per Rule 17):** Operates with zero internet connectivity via local SQLite (`schema.sql` v1 + additive `sync_schema.dart` v2 outbox), Pure-Dart Vedic calculations, and AES-256-GCM encrypted backups.
* **Sovereign Delta Sync API (`/api/v1/mobile/sync/*`):** Bidirectional delta push/pull (`mobile_sync_records`, `sync_audit_logs` via migration `0054`) with strict JWT `org_id` isolation, microsecond server-clock cursors, deletion permanence, and manual conflict flagging *(legacy `crm_contacts` / `books_invoices` sync links removed in Phase D1; `crm_contact_id` column dropped in D4)*.
* **Offline build:** Sync is hidden. A visible cloud toggle is PLANNED.

---

### Core runtime migration (PARTIAL until verified rollout)

The separate core runtime PR targets Node 22.24.0 in Docker and core CI and
requires Node 22.24.0 or newer in the 22.x line. This host bootstrap/restore
companion does not upgrade application dependencies or the production Docker
image. Both changes remain blocked until image-rollback safeguards are
reviewed, approved and verified in isolated Docker CI and the Director
authorizes the coherent rollout. Do not merge the grouped Hono/node-server
dependency upgrade before a verified runtime migration. Node 22 reaches end
of support in April 2027; plan its successor before then.

## 3. Getting Started & Development Commands

**PARTIAL** — CI covers selected apps. Run checks inside the affected app.
Use Rule 01 for branch controls, Rule 04 for historical migration recovery,
Rule 17 for mobile release ownership, Rule 21 for Play versions and notes,
and Rules 19 and 24 for local settings and CI credentials.

Install dependencies at the root and separately for each app you run.
The optional root Next.js server and Core API both default to port 3000.
Set `PORT=3001 npm run dev:backend` and configure the local API client
accordingly when running both.


### Running Individual Services Locally
```bash
npm ci --legacy-peer-deps
npm --prefix frontend/apps/admin ci --legacy-peer-deps
npm --prefix frontend/apps/astrology ci --legacy-peer-deps

# Backend Core API (Port 3000)
npm run dev:backend

# Python FastAPI Heavy Worker (Port 8000)
(cd backend/services/heavy-worker \
  && python3 -m venv venv \
  && venv/bin/python -m pip install -r requirements.txt \
  && venv/bin/python -m uvicorn app.main:app --port 8000)

# Individual Frontend Applications
npm run dev:admin       # Superadmin Command Console (Port 3100)
npm run dev:astrology   # Vedic Jyotish & Ephemeris (Port 3104)
npm --prefix frontend/apps/yagya-ashram run dev -- -p 3105 # Vedic IKS Portal (Port 3105)
```

---

## 4. Pre-Commit Verification Suite

Merge readiness requires at least 15 minutes from PR opening or latest substantive commit, all required CI checks green for the current head, and review findings addressed under [Rule 01 §2.2](rules/01-branching-and-git.md#22-mandatory-review-window-director-direction-2026-12-23).

Before pushing to any branch, developers and AI agents must run:
```bash
npm run ci:check-limits    # Enforces Rule 12 (< 250 lines per backend file)
npm run ci:verify-db       # Database Schema Symmetry & Drift Verifier (requires configured test PostgreSQL)
npx tsc --noEmit          # Root TypeScript Quality Check
npm run lint              # ESLint Quality Gate
```

### Running Automated Test Suites
```bash
npx tsx backend/tests/test-org-scoped-roles-and-limits.ts      # Org-Scoped Roles & TC Limits
npx tsx backend/tests/test-astrology-deep-reports.ts           # Ephemeris & Worker Dispatch
npx tsx backend/tests/test-astrology-ayanamsa-and-pdf.ts       # Ayanamsha Systems, Geocentric Frame & PDF
npx tsx backend/tests/test-backup-and-disaster-recovery.ts     # Sovereign Backup & Disaster Recovery API
npx tsx backend/tests/test-admin-ip-allowlist.ts               # Superadmin IP Guard & Perimeter Testing
npx tsx backend/tests/test-observability-and-webhook-retry.ts   # /metrics, Correlation IDs & Webhook Retry Backoff
```

---

## 5. Deployment Protocol & Zero-Downtime Releases

The VPS runs the **backend only**, as a Docker Compose stack (`api`,
`heavy-worker`, `migrate`, `caddy`, `cloudflared`). The database is external
Neon (`DATABASE_URL`); every frontend is deployed to Cloudflare Workers.

```bash
# Automatic: push to main → .github/workflows/deploy-vps.yml
#            → infrastructure/scripts/docker-deploy.sh
#            (build images → run migrations → compose up → health checks)

# Manual backend deploy on the VPS
bash infrastructure/scripts/docker-deploy.sh

# Verify live production health
curl -s https://api.nasven.com/health
```

Production containers:

```text
nasven-api-1            healthy   127.0.0.1:3000
nasven-heavy-worker-1   healthy   127.0.0.1:8000
nasven-caddy-1          running   80/443
nasven-cloudflared-1    running   api.nasven.com tunnel
```

Frontends are not deployed here. `deploy-frontend.yml` builds each changed app
with `@opennextjs/cloudflare` and deploys it to its Cloudflare Worker.

### Preview before production

Every website change is reviewed on a **Cloudflare Preview** first. Opening a PR
that touches `frontend/apps/**` makes `deploy-frontend-preview.yml` run
`wrangler preview`; it comments the isolated `workers.dev` URL on the PR. The
custom domain and live traffic are untouched, and the preview is deleted when
the PR closes. Manual preview:

```bash
./scripts/frontend/deploy-worker.sh nasven-site --preview
./scripts/frontend/deploy-worker.sh nasven-site --preview --name review-1
```

Production deploys only after merge to `main`.

---

## License

This repository is licensed under the **Apache License, Version 2.0** — see
[LICENSE](LICENSE) and [NOTICE](NOTICE).

In plain words, you may use, modify, distribute and **commercialise** this code,
including in a closed product, provided that you:

1. keep the copyright notice, the `LICENSE` file and the `NOTICE` file,
2. state clearly in modified files that you changed them, and
3. do not use the NASVEN or NavaSanganakah names, logos or the "NASVEN Jyotish"
   application identity to suggest endorsement.

The licence also carries an express patent grant, and it comes with **no
warranty** — the software is provided "as is".

### Notes for this project

- Third-party packages keep their own licences; the Flutter and npm dependency
  trees are unaffected by the licence above.
- The city directory in `assets/data/cities.tsv` (in the
  `nasven-astrology-offline` repo) is
  derived from public GeoNames-derived data; keep its attribution when you
  redistribute it.
- A derivative published on an app store must use its own application id, its own
  signing key and its own name.

### Automated security gates (PARTIAL)

[Rule 28](rules/28-security-gates.md) covers workflow linting, new high findings and activation of the main ruleset by an administrator. Section B (2027-01-02) adds mandatory per-PR security gates, including workflow security and the IAM/WIF diff before cloud changes.

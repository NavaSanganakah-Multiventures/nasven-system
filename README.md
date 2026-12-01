# NASVEN SOVEREIGN SYSTEM — MASTER ENTERPRISE REPOSITORY

**Company:** NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED  
**Brand:** NASVEN  
**Director & Founder:** Acharya Pandit Dheerendra Tripathi ("Sir")  
**Corporate Identity Number (CIN):** U62011MP2026OPC087708 | **PAN:** AAMCN2157L | **TAN:** BPLN09084F  
**Official Email:** info@navasanganakah.com  
**Registered Office:** C/O Dheerendra Tripathi, Ward No. 02, Gindorhaat, Biaora, Rajgarh- 465677, MP, India  
**Corporate Office:** Ward no. 2, Gindorhat, Suthaliya (Dist. Rajgarh), Madhya Pradesh, 465677 India  
**Primary Production VPS:** Dedicated Linux Engine (`api.nasven.com` on `3.6.15.179`)

---

## 1. 3-Tier Sovereign Monorepo Architecture

The entire digital ecosystem is consolidated within this single sovereign monorepo without third-party vendor lock-in:

```text
nasven-system/
├── backend/                       [Pure Central Backend Gateway & Compute Engine]
│   ├── services/
│   │   ├── core-api/              (Node.js 22 LTS + TypeScript + Hono.js on Port 3000)
│   │   └── heavy-worker/          (Python 3.11 FastAPI Standalone Async Worker on Port 8000)
│   ├── shared/database/           (In-Built Local PostgreSQL Schemas & Migrations 0001-0029)
│   ├── scripts/ci/                (Automated Modularity, Line-Limit & Schema Symmetry Verifiers)
│   ├── tests/                     (End-to-End API Integration & Regression Test Suites)
│   └── docs/                      (Authoritative Technical API Specifications - Zero Guesswork)
│
├── frontend/                      [Turborepo + pnpm Sovereign Monorepo Workspace]
│   ├── turbo.json                 (Monorepo build cache orchestration)
│   ├── pnpm-workspace.yaml        (Workspace package linking)
│   ├── packages/                  (Shared Design System, Tailwind Primitives, SDK & Types)
│   └── apps/                      (120+ Independent Sovereign Next.js Apps)
│       ├── admin/                 (@nasven/admin - Superadmin Command Console on Port 3100)
│       ├── lms/                   (@nasven/lms - Aditya Anveshan Swadhyay Vedika on Port 3101)
│       ├── crm/                   (@nasven/crm - NASVEN Sovereign CRM on Port 3102)
│       ├── books/                 (@nasven/books - Sovereign Accounting & ERP on Port 3103)
│       ├── astrology/             (@nasven/astrology - Vedic Jyotish & Ephemeris on Port 3104)
│       ├── yagya-ashram/          (@nasven/yagya-ashram - Yagya Ashram Sovereign Portal on Port 3105)
│       ├── marketplace/           (@nasven/marketplace - Sovereign App & Integration Directory on Port 3106)
│       ├── portal/                (@nasven/portal - Sovereign Client Self-Service Workspace on Port 3107)
│       └── nasven-site/           (@nasven/nasven-site - Corporate & Public Portal on Port 3001)
│
└── infrastructure/                [Sovereign VPS Engine & High-Availability Mesh]
    ├── caddy/                     (Caddyfile Reverse Proxy with Automatic SSL via Cloudflare)
    ├── pm2/                       (Production Multi-Port Ecosystem - ecosystem.config.js)
    ├── livekit/                   (Standalone Sovereign WebRTC Media Server on Port 7880)
    ├── coturn/                    (STUN/TURN Media Relay Server on Port 3478)
    ├── mesh-network/              (WireGuard 10.100.0.x Secure Private VPN Mesh on Port 51820)
    └── scripts/                   (VPS Provisioning setup-vps.sh, instant lsyncd replication, staging)
```

---

## 2. Supreme Architectural Laws & Constitution

All development is governed by `rules/00-SAMVIDHAN.md`. Key foundational rules:

### A. Sovereign In-Database Cross-Module Mesh (Rule 09)
* **Zoho-Antithesis Law:** Strictly reject Zoho's fragmented multi-database model with fragile webhooks, API rate limits, and duplicate customer tables. All modules (LMS, Books, CRM, Astrology, Desk, Yagya) operate on a single unified PostgreSQL database routed via `Rule 18` (`Neon PostgreSQL` via Cloudflare Hyperdrive on `RUNTIME=workers`, or local `127.0.0.1:5432` on dedicated Linux VPS fallback).
* **Zero-Copy In-Database Linking:** Student enrollments, Books invoices, CRM leads, and Desk tickets link in sub-millisecond atomic transactions (`< 1ms` latency, 0% background sync overhead).
* **Multi-Module Organizations:** An organization can dynamically activate any combination of modules (`enabled_modules` in `organizations.module_settings`). A user with `role = 'OWNER'` exercises sovereign administrative ownership across all enabled modules under that `org_id`.
* **Universal 360° Profile:** `GET /api/v1/crm/contacts/:id/profile-360` merges CRM deals, Books invoices/ledgers, LMS enrolled courses, and Desk tickets in a single high-performance query, rendered in real time via the dual-tab 360° Data Mesh slideout drawer in the CRM frontend.
* **1-Click Deal-to-Invoice Conversion (`POST /api/v1/crm/deals/:id/convert-to-invoice`):** Won sales deals in CRM automatically convert into official Books GST invoices with zero-latency in-database linking (`source_module: 'crm'`), instantly updating ledger balances without webhooks.
* **Books Cross-Module Mesh & CRM Contact Auto-Selection:** Creating an invoice in Books seamlessly links to CRM contacts (`GET /api/v1/crm/contacts`), populating legal customer identity, GSTIN, phone, email, and billing address in 1 click.
* **Bi-Directional Books ↔ CRM Relational Sync (Migration 0033):** Direct foreign key `books_invoices.contact_id REFERENCES crm_contacts(id)` with index `idx_books_invoices_contact`. Invoices created in Books auto-lookup or auto-upsert into `crm_contacts`, and won deals or payment receipts auto-update deal stages and client ledger profiles in sub-millisecond atomic transactions.
* **Unified Account Directory (`GET /api/v1/books/customers`):** Returns all CRM contacts joined with live Books billing metrics (`total_billed`, `total_paid`, `outstanding_balance`, `invoice_count`), guaranteeing mathematical symmetry between Books customer ledgers and CRM profiles.
* **Telephony & Recovery Bridge (Plivo Extension):** Outbound Two-Legged Bridge Calls integrated directly into the CRM Contact Drawer and Books Invoice Detail Panel, enabling single-click balance recovery with call recording. SMS is intentionally not part of this extension.
* **Unified Revenue & Origin Tracking:** Invoices record `source_module` (`CRM`, `LMS`, `SUBSCRIPTIONS`, `ASTROLOGY`, `YAGYA`, `MANUAL`) with color-coded badges and bounded filtering (`GET /api/v1/books/invoices?source_module=...`). Subscriptions and paid LMS course enrollments automatically write official GST records into `books_invoices`.
* **Bulk Contact Import (`POST /api/v1/crm/contacts/bulk`):** Atomic CSV parser and batch ingestion for institutional leads, contacts, and corporate partners.

### B. Hyper-Scale Billion-Record Performance Laws (Rule 10)
* **B-Tree RAM Bounds:** Every operational table MUST include `org_id UUID` with composite B-Tree indexes (`INDEX (org_id, created_at DESC)`). In a table of 1,000,000,000 (एक अरब) rows, RAM tree depth is bounded to 3-4 hops (~0.1-0.2ms lookup).
* **Declarative Partitioning (PLANNED — not yet applied):** The target design partitions high-volume tables (`books_invoices`, `lms_daily_attendance`, `desk_ticket_messages`, `security_audit_logs`) by `RANGE (created_at)` so pruning ignores 99% of data slices. No table is partitioned today — no migration contains `PARTITION BY` yet. The conversion (table rewrite + rename + monthly partition auto-create) is a maintenance-window task and must not be claimed as shipped until the migration lands.
* **Heavy Worker Pipeline:** CPU-heavy tasks (PDF generation, OCR, bulk exports, ephemeris calculations) are asynchronously offloaded to the Python FastAPI Heavy Worker (`HTTP 202 Accepted`), preserving primary database availability.

### B2. Observability & Delivery Reliability (Rule 09.8 / Rule 10)
* **Prometheus `/metrics` Endpoint:** `GET /metrics` exposes a zero-dependency in-memory registry in the Prometheus text format (`nasven_http_requests_total`, `nasven_http_request_duration_ms`, `nasven_http_requests_in_flight`, `nasven_db_pool_connections`, `nasven_process_*`, `nasven_webhook_*`). Access is restricted to the loopback interface (direct scrape, no proxy headers) or a `Authorization: Bearer $METRICS_TOKEN` caller — public traffic through Caddy always receives `403 METRICS_FORBIDDEN`.
* **Correlation IDs:** Every response carries `X-Request-Id` (generated with `crypto.randomUUID()` or propagated when supplied) and the 500 handler echoes it as `error.requestId`. All request logs are single-line JSON (`event: "http_request"` with `request_id`, `route`, `status`, `duration_ms`, `org_id`, `user_id`) — filterable with `jq` and ready for any log collector.
* **Webhook Delivery Retries:** Outbound webhooks retry transient failures (network error, timeout, `408`, `425`, `429`, `5xx`) with exponential backoff (1s, 5s; max 3 attempts by default, `WEBHOOK_MAX_ATTEMPTS` override) while `4xx` contract errors stay final. Attempt 1 is awaited; retries run in the background so an API response never waits on a slow subscriber. Every attempt is logged in `organization_webhook_logs` with `attempt`, `max_attempts`, a shared `delivery_id` (`X-Nasven-Delivery`, for receiver de-duplication), `next_retry_at`, and the `X-Nasven-Attempt: n/max` header.

### B3. AI Staff — Proactive Agent Foundation (Rule 09.9)
* **Autonomy as a ceiling:** `PUT /api/v1/ai-staff/settings` sets the org ceiling (`SUGGEST` | `APPROVE` | `AUTO` | `FULL`, default `APPROVE`) plus quiet hours, daily action/call caps and a monthly AI cost cap. No policy can run above the ceiling, and specific tools (parent calls) are pinned lower still.
* **Natural-language policies:** `POST /api/v1/ai-staff/policies/preview` takes a Hindi/English sentence ("har Somwar subah 9 baje bakaya fees ka reminder bhejo") and returns the machine-readable policy it understood **plus a dry-run** (how many entities, how much money, real sample names). A deterministic parser handles common phrasings with no model call; the existing AI orchestrator handles the rest.
* **Nothing runs untrusted:** every policy is validated against a fixed tool/event catalogue (`policy.catalog.ts`), the tool's own ceiling and the org ceiling before it can be saved.
* **Kill switch:** `POST /api/v1/ai-staff/kill-switch` pauses every policy at once; activation is refused (HTTP 409 `AI_KILL_SWITCH_ON`) while it is on.
* **Internal event bus:** `event_outbox` + `EventDispatcher` (outbox pattern, `FOR UPDATE SKIP LOCKED`, squared backoff) turns domain events into policy runs; `attendance.marked` is the first producer. Phase 0 records what it *would* do (`agent_actions`, `PENDING_APPROVAL`) — message sending starts in Phase 1.
* **Ledger:** `agent_actions` and `action_outcomes` power the dashboard ("aaj kya kiya") and the closed loop ("kya kaam aaya").
* **Outbound packs (migration 0040):** `POST /api/v1/ai-staff/actions/:id/dispatch` sends one `READY` action (absence alerts and overdue-invoice reminders) through a kill-switch / quiet-hours / opt-out / per-day-dedupe pipeline. The only transport records `SIMULATED` on the **WhatsApp** channel — SMS and its Plivo wiring were removed on purpose, and the WhatsApp provider is still "coming soon".
* **Approval inbox:** `approval_requests` (migration 0037) holds every action that needs a human — `APPROVE`-level policies, approval-pinned tools (parent calls) and amounts above ₹25,000 even at `AUTO`/`FULL`. `GET /api/v1/ai-staff/approvals` + `POST /approvals/:id/decide`; approve moves the action to `READY`, reject to `SKIPPED`, 48-hour deadline, double-decide refused.
* **Conversational AI Staff Copilot & Universal Mesh (Migration 0039):** Dedicated cloud platform-style chat engine in Admin Console (`POST /api/v1/ai-staff/chat`) with persistent conversation history (`ai_chat_conversations`, `ai_chat_messages`). Enables institutional leaders to chat in natural Hindi/English with real-time direct execution tools (`books.list_overdue_invoices`, `lms.list_absentees`, `desk.list_tickets`, `crm.pipeline_summary`) rendering rich visual cards and a dry-run policy **draft** (`policy.create_draft`). Messages the regex intents cannot classify go through a **model-driven planner** (`ai-copilot.planner.ts`) that may pick exactly one **read** tool from `ai-copilot.tool-registry.ts` — writes stay deterministic, so a model can never trigger one — activation stays an explicit, separate call (Rule 14 §4.2). Chat sessions are scoped per user inside the org. Seamlessly joined with the Universal Data Mesh across Desk (`desk_tickets.contact_id`), LMS School batches (`lms_batch_students.contact_id`), and Telephony (`extension_activity_logs.contact_id`) for unified CRM 360° visibility.

### C. In-House Security & Role Isolation (Rule 02)
* **Single Universal Identity:** All users reside strictly in `users`. Roles are strictly isolated per organization in `organization_members` (`uq_org_user`).
* **Educational Single-School Limit (Default ON):** Schools/Gurukuls enforce statutory single regular enrollment limits requiring Transfer Certificates (TC), while permitting custom coaching policies.
* **1-Click Business Provisioning (`POST /api/v1/auth/ensure-business-org`):** Authenticated users (including students) can activate their separate business workspace where they are `OWNER` with Books/CRM rights, guaranteeing 100% mathematical data isolation from educational organizations.
* **Zero-Env Database Law (`Rule 02` & `Rule 18`):** `DATABASE_URL` is permanently eliminated. Database connections use Cloudflare `HYPERDRIVE` binding on `workers` or local loopback `127.0.0.1:5432` blocked by UFW on dedicated VPS nodes.
* **Dual-Zone Storage Vault:** Public assets streamable via `/api/v1/storage/public/:file_id`; confidential records protected under `/api/v1/storage/files/:file_id` requiring valid JWT and tenant authorization.
* **Superadmin Perimeter IP Guard & Access Hardening (Rule 02.9):** Dual-layer IP allowlist (`ADMIN_ALLOWED_IPS`) with CIDR subnet and wildcard matching on Next.js (`frontend/apps/admin/middleware.ts`) and Core API (`superAdminOnlyMiddleware`). Unauthorized IPs are blocked with HTTP 403 `FORBIDDEN_IP_RESTRICTED`. Includes emergency rescue key (`ADMIN_EMERGENCY_KEY`) for secure bypass during dynamic IP reassignment.

### D. Sovereign Disaster Recovery & Encrypted Backups (Rule 11)
* **3-2-1 Backup Strategy:** Primary VPS + Local 7-day snapshot cache (`/var/nasven/backups`) + Off-site Cloudflare R2 Vault (`nasven-backups/snapshots`).
* **Zero-Knowledge Military Encryption:** Snapshots are encrypted with `OpenSSL AES-256-CBC` and PBKDF2 (100,000 iterations). Raw database dumps, file vaults, and secrets are unreadable without the Master Passphrase.
* **1-Command Outbound Pull Restore:** Brand-new Ubuntu VPS instances restore in under 5 minutes with zero cloud lock-in via `sudo bash infrastructure/scripts/vps-disaster-restore.sh`.
* **Superadmin Control APIs:** `POST /api/v1/system/backups/trigger`, `GET /api/v1/system/backups`, and `GET /api/v1/system/backups/status`.

### E. Code Modularity & Documentation Duties (Rule 06, 12, 13, 14)
* **Rule 12 (Sub-250 Lines):** No single file in `backend/services/core-api/src` may exceed 250 lines. Modularity is enforced by CI.
* **Rule 13 (Real-Time API Docs):** Whenever an endpoint is added or modified, `backend/docs/<module>.md` MUST be updated in the exact same turn.
* **Rule 14 (README Synchronization):** Whenever major architectural laws, modules, or capabilities are introduced, the root `README.md` MUST be updated in the exact same turn.
* **Rule 20 (Corporate Registration & Vedic IKS Compliance):** All portals operate under `NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED` (`CIN: U62011MP2026OPC087708`, `NIC 62011`) strictly for digital deliverables, educational/research IKS software, and non-deterministic framing — zero donation/80G collection portals, zero physical goods retail, and mandatory verbatim `GLOBAL_FOOTER_DISCLAIMER` & `RESEARCH_OUTPUT_NOTICE` notices.
* **AI providers (local-first roadmap):** `GET /api/v1/ai/capabilities` reports each provider as `AVAILABLE` / `NOT_CONFIGURED` / `COMING_SOON` / `UNAVAILABLE` with `installable: false` — the platform never installs or pulls a model. The rented GPU node (`LOCAL_AI_ENABLED` + `LOCAL_AI_BASE_URL`, WireGuard-only) sits before the deterministic fallback and is skipped while it is not provisioned. See `backend/docs/ai-providers.md`.
* **Rules 14 & 15 (Autonomous Agents, Observability):** `rules/14-autonomous-agents.md` governs AI Staff (autonomy ceiling, tool catalogue, approval classes, kill switch, voice, coding agents); `rules/15-observability.md` governs metrics, logs, correlation ids and the `/metrics` lockdown.
* **Rule 16 (Client Portal):** `rules/16-client-portal.md` governs the Client Portal module (`backend/services/core-api/src/modules/portal/`) — the narrow, named exception for client-owned GitHub repositories and Cloudflare accounts, AES-256-GCM credential custody, 1-click offboarding and the `portal.*` AI Staff tools.

### F. Sovereign Vedic Astrology & Ephemeris Engine (Rule 09.5)
* **Selectable Ayanamsha Systems:** Mathematical support for 7 classical and modern ephemeris standards: Lahiri (Chitra Paksha), B.V. Raman, KP (Krishnamurti Padhdhati), Sri Yukteshwar, True Chitra Paksha, Surya Siddhanta, and Sayana (Tropical 0°).
* **Geocentric vs Topocentric Coordinate Frames:** Classical Vedic Earth-center calculation frame (`geocentric`, Brihat Parashara Hora Shastra standard) vs surface observer with lunar and diurnal parallax (`topocentric`).
* **High-Precision Janma Kundli PDF Pipeline:** Asynchronously offloaded to Python Heavy Worker (`POST /reports/deep`), generating branded Janma Patrika with authentic North Indian diamond chart grid, planetary nirayana positions, nakshatra padas, yogas, doshas & pariharas, automatically indexed into `media_files` for dual-zone streaming.
* **Consultancy & Appointment Booking Engine:** Guest & authenticated Acharya consultation booking (`/api/v1/astrology/consultations/*`, frontend `/consult` & `/consult/manage`), live slot availability, public booking-token status tracker, `.ics` calendar export, free initial callback & Razorpay-backed consultation tiers (`astrology_consultation_services`, `astrology_appointments`), automatic Rule 09 CRM `crm_contacts` lead synchronization, and email notifications.
* **Complete 21-Tool Sovereign Web Suite & Saved Kundli Dashboard:** Dedicated Hindi/English calculation tools (`/tools/ashtakavarga`, `/tools/varga` D1–D60, `/tools/lalkitab`, `/tools/bnn`, `/tools/ephemeris`, etc.) paired with city search, URL query prefill, and authenticated `saved_kundlis` (`astrology_kundlis`) create/list/delete management (`DELETE /api/v1/astrology/kundli/:id`).

### G. Sovereign Custom Integrations & Webhooks Engine (Rule 09.8)
* **Inbound Scoped API Keys (`/api/v1/integrations/api-keys`):** Cryptographic 24-byte hex keys (`nas_live_...`) with fine-grained scopes (`crm:read`, `crm:write`, `books:read`, `books:write`, `desk:read`, `desk:write`, `lms:read`, `lms:write`, or `all`). Stored strictly as one-way SHA-256 hashes (`key_hash`) with automatic `last_used_at` telemetry.
* **Outbound Event-Driven Webhooks (`/api/v1/integrations/webhooks`):** Automatic event dispatch for `invoice.created`, `invoice.paid`, `contact.created`, and `deal.won`. Every outbound payload is cryptographically signed with HMAC SHA-256 (`X-Nasven-Signature: sha256=...`) for tamper-proof consumer verification.
* **Cryptographic Delivery Audit Trail (`organization_webhook_logs`):** Sub-millisecond latency tracking, HTTP status codes, and response bodies logged for full observability and debugging.
* **Zero-Auth Inbound Ingestion (`POST /api/v1/integrations/incoming/:token`):** Secure tokenized webhook endpoints allowing third-party services (Typeform, Google Forms, WooCommerce, Shopify, Zapier) to ingest leads directly into `crm_contacts` or support tickets into `desk_tickets` without exposing user credentials.

### H. Navasanganakah Vedic Enterprise Operating System (V-OS) (Rule 12)
* **Kaal-Jnana & Muhurta Engine (`/api/v1/vedic-os/muhurta`):** Real-time in-memory calculation of Choghadiya (Amrit, Shubh, Labh, Char, etc.) and Planetary Horas without database latency. Automatically synchronizes enterprise actions (invoice settlements, high-value deal signing, academic batches) with auspicious planetary timings.
* **Samkhya Tri-Guna Psychometrics (`/api/v1/vedic-os/triguna`):** Analyzes workforce behavioral dynamics across Sattva (wisdom/clarity), Rajas (velocity/execution), and Tamas (stability/archival). Ingests task velocity and accuracy telemetry to dynamically generate Triguna Profile Scores and recommend optimal task allocation.
* **Vastu Shastra Spatial Intelligence (`/api/v1/vedic-os/vastu`):** Maps campus and office quadrants into 16 cardinal/inter-cardinal zones. Cross-analyzes Books receivables (Agneya/Fire & Uttar/Water) and Desk employee stress (Nairritya/Earth & Vayavya/Air) to produce automated architectural and environmental energy remediation insights.
* **Paninian Deterministic Grammar Parser (`/api/v1/vedic-os/parser`):** Computational Sanskrit-inspired linear $O(n)$ context-free state-machine parsers replacing catastrophic backtracking regex for corporate identifiers (PAN, GSTIN, CIN) in sub-100 microsecond execution time.

### I. Zero-Impact Marketplace & Extension Ecosystem (Rule 13)
* **Zero Core Pollution Law:** External communication tools (WhatsApp Cloud API, Plivo Telephony, Arattai) never contaminate core business logic. They connect via abstract provider interfaces (`IMessagingProvider`, `IVoiceCallProvider`) registered in `ExtensionProviderRegistry`.
* **Write Once, Serve Everywhere:** Extensions written once are accessible across CRM (Click-to-Call, Send-WhatsApp), LMS (batch broadcasts, exam notifications), Books (payment reminders), and Desk (ticket status alerts).
* **AES-256-GCM Sovereign Credential Vault:** Tenant configurations and vendor API secrets stored in `organization_extensions` are encrypted using in-house AES-256-GCM. Decryption occurs only at the instant of outbound dispatch.
* **Sub-10ms Inbound Webhook Ingestion:** Inbound webhooks (`POST /api/v1/marketplace/webhooks/:slug`) verify HMAC-SHA256 signatures, parse inbound messages, and log to `extension_activity_logs` in sub-10ms.
* **Dedicated Marketplace Portal (`frontend/apps/marketplace` on Port 3106):** 1-Click browsing, credential configuration, webhook endpoint display, and real-time communication audit trail at `marketplace.nasven.com`.

### J. Sovereign Offline Mobile Architecture & Delta Sync (Rule 17)
* **100% Offline-First Mobile App (`mobile/apps/astrology_offline`):** Operates with zero internet connectivity via local SQLite (`schema.sql` v1 + additive `sync_schema.dart` v2 outbox), Pure-Dart Vedic calculations, and AES-256-GCM encrypted backups.
* **Sovereign Delta Sync API (`/api/v1/mobile/sync/*`):** Bidirectional delta push/pull (`mobile_sync_records`, `sync_audit_logs` via migration `0054`) with strict JWT `org_id` isolation, microsecond server-clock cursors, deletion permanence, manual conflict flagging for money-bearing rows, and automatic `crm_contacts` cross-module sync for `clients`.
* **Instant Air-Gap Toggle:** Turning Cloud Sync OFF executes zero background or foreground network requests cleanly.

---

## 3. Getting Started & Development Commands

### Running Individual Services Locally
```bash
# Backend Core API (Port 3000)
npm run dev:backend

# Python FastAPI Heavy Worker (Port 8000)
npm run start:worker

# Individual Frontend Applications
npm run dev:admin       # Superadmin Command Console (Port 3100)
npm run dev:lms         # LMS / Aditya Anveshan Vedika (Port 3101)
npm run dev:crm         # Sovereign CRM (Port 3102)
npm run dev:books       # Sovereign Accounting & ERP (Port 3103)
npm run dev:astrology   # Vedic Jyotish & Ephemeris (Port 3104)
npm run dev:marketplace # Sovereign App Directory (Port 3106)
```

---

## 4. Pre-Commit Verification Suite

Before pushing to any branch, developers and AI agents must run:
```bash
npm run ci:check-limits    # Enforces Rule 12 (< 250 lines per backend file)
npm run ci:verify-db       # Database Schema Symmetry & Drift Verifier (86/86 components)
npx tsc --noEmit          # Root TypeScript Quality Check
npm run lint              # ESLint Quality Gate
```

### Running Automated Test Suites
```bash
npx tsx backend/tests/test-sovereign-cross-module-mesh.ts      # Rule 09 Mesh & 360° Profile
npx tsx backend/tests/test-org-scoped-roles-and-limits.ts      # Org-Scoped Roles & TC Limits
npx tsx backend/tests/test-books-payments-and-pdf.ts           # Books GST Invoicing & Payments
npx tsx backend/tests/test-crm-deals-and-desk-sla.ts           # CRM Deals Pipeline & Desk SLA
npx tsx backend/tests/test-crm-360-and-deals.ts               # CRM 360° Data Mesh & Deal-to-Invoice Conversion
npx tsx backend/tests/test-astrology-deep-reports.ts           # Ephemeris & Worker Dispatch
npx tsx backend/tests/test-astrology-ayanamsa-and-pdf.ts       # Ayanamsha Systems, Geocentric Frame & PDF
npx tsx backend/tests/test-backup-and-disaster-recovery.ts     # Sovereign Backup & Disaster Recovery API
npx tsx backend/tests/test-admin-ip-allowlist.ts               # Superadmin IP Guard & Perimeter Testing
npx tsx backend/tests/test-plivo-telephony-and-sms.ts          # Plivo Telephony & SMS Provider Engine
npx tsx backend/tests/test-books-crm-sync-and-plivo-ui.ts      # Books <-> CRM Unified Sync & Telephony Bridge
npx tsx backend/tests/test-observability-and-webhook-retry.ts   # /metrics, Correlation IDs & Webhook Retry Backoff
npx tsx backend/tests/test-ai-staff-foundation.ts              # AI Staff: autonomy, policy compiler, dry-run, kill switch, event bus
```

---

## 5. Deployment Protocol & Zero-Downtime Releases

All production releases occur on the Dedicated Linux VPS (`3.6.15.179`) via PM2 and Caddy:
```bash
# 1. Pull latest code on main branch
git pull origin main

# 2. Execute incremental database migrations atomically
npx tsx backend/scripts/ci/run-migrations.ts

# 3. Reload PM2 services gracefully
sudo pm2 restart nasven-core-api nasven-app-books nasven-app-crm && sudo pm2 save

# 4. Verify live production health
curl -s http://127.0.0.1:3000/health
```

Production services status:
```text
┌────┬────────────────────────────┬─────────┬─────────┬──────────┬────────┬──────────┐
│ id │ name                       │ version │ mode    │ pid      │ status │ mem      │
├────┼────────────────────────────┼─────────┼─────────┼──────────┼────────┼──────────┤
│ 0  │ nasven-core-api            │ N/A     │ fork    │ 231013   │ online │ 61.2mb   │
│ 1  │ nasven-admin-portal        │ 15.5.28 │ fork    │ 222340   │ online │ 167.3mb  │
│ 2  │ nasven-app-lms             │ 15.5.28 │ fork    │ 222351   │ online │ 176.0mb  │
│ 3  │ nasven-app-crm             │ 15.5.29 │ fork    │ 222352   │ online │ 169.2mb  │
│ 4  │ navasanganakah-site        │ 0.1.0   │ fork    │ 222359   │ online │ 57.7mb   │
│ 5  │ nasven-site                │ 0.1.0   │ fork    │ 222365   │ online │ 58.3mb   │
│ 6  │ nasven-app-astrology       │ 15.5.28 │ fork    │ 225340   │ online │ 177.9mb  │
│ 7  │ nasven-app-yagya-ashram    │ 15.5.28 │ fork    │ 222378   │ online │ 182.8mb  │
│ 8  │ nasven-app-books           │ 15.5.28 │ fork    │ 228916   │ online │ 172.2mb  │
│ 9  │ nasven-heavy-worker        │ 1.0.0   │ fork    │ 225338   │ online │ 26.0mb   │
└────┴────────────────────────────┴─────────┴─────────┴──────────┴────────┴──────────┘
```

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
- The city directory in `mobile/apps/astrology_offline/assets/data/cities.tsv` is
  derived from public GeoNames-derived data; keep its attribution when you
  redistribute it.
- A derivative published on an app store must use its own application id, its own
  signing key and its own name.

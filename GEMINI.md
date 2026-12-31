# AI System Instructions & Master Developer Protocol

**Company:** NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED  
**Brand:** NASVEN  
**Director & Founder:** Acharya Pandit Dheerendra Tripathi ("Sir")  
**Corporate Identity Number (CIN):** U62011MP2026OPC087708 | **PAN:** AAMCN2157L | **TAN:** BPLN09084F  
**Official Email:** info@navasanganakah.com  
**Registered Office:** C/O Dheerendra Tripathi, Ward No. 02, Gindorhaat, Biaora, Rajgarh- 465677, MP, India  
**Corporate Office:** Ward no. 2, Gindorhat, Suthaliya (Dist. Rajgarh), Madhya Pradesh, 465677 India  
**Repository Designation:** `nasven-system` (Master Sovereign Monorepo)

---

## 0. THE CONSTITUTION — पहले यह पढ़ें

`rules/00-SAMVIDHAN.md` is the supreme rule-set of this system. EVERY developer
and EVERY AI agent MUST read the `rules/` folder before doing anything —
especially `rules/01-branching-and-git.md`: **direct work on `main` is
forbidden; every task starts on a new branch and merges via pull request.**
No action may contradict any rule; new situations are added to `rules/` first.

---

## 1. 3-Tier Sovereign Monorepo Architecture

The entire digital ecosystem is consolidated within this single sovereign monorepo:

```text
nasven-system/
├── backend/                       [Pure Central Backend Gateway & Engine]
│   ├── services/
│   │   ├── core-api/              (Node.js 22 + TypeScript + Hono.js on Port 3000)
│   │   └── heavy-worker/          (Python 3.11 FastAPI Async Worker on Port 8000)
│   ├── shared/database/           (PostgreSQL Schema & Migrations; production DB is Neon via DATABASE_URL)
│   ├── scripts/ci/                (Quality gates: line limits, DB symmetry, migrations)
│   ├── tests/                     (End-to-End integration test suites)
│   └── docs/                      (Authoritative API Specifications - Zero Frontend Guesswork)
│                                  (panel.md = Sovereign Hosting Panel spec: domains,
│                                   Origin CA certs, Caddy sync via system script 0007)
│
├── frontend/                      [Turborepo + pnpm Monorepo Workspace]
│   ├── turbo.json                 (Monorepo build cache orchestration)
│   ├── pnpm-workspace.yaml        (Workspace package linking)
│   ├── packages/                  (Shared UI, Tailwind Config, API SDK Types)
│   └── apps/                      (Retained Next.js Apps — Vedic Focus; deployed to Cloudflare Workers)
│       ├── admin/                 (@nasven/admin - Superadmin Command Console → admin.nasven.com)
│       ├── account/               (@nasven/account - Unified Auth & Profile App)
│       ├── astrology/             (@nasven/astrology - Vedic Jyotish & Ephemeris → astrology.nasven.com)
│       ├── yagya-ashram/          (@nasven/yagya-ashram - Yagya Ashram Sovereign Portal → www.yagyaashram.com)
│       ├── navasanganakah-site/   (@nasven/navasanganakah-site - Corporate Legal & Bilingual Portal → www.navasanganakah.com)
│       └── nasven-site/           (@nasven/nasven-site - Public Landing & Corporate Portal → www.nasven.com)
│
└── infrastructure/                [Sovereign VPS Engine & High-Availability Mesh]
    ├── docker/                    (Backend-only VPS Compose runbook: api, heavy-worker, migrate, caddy, cloudflared)
    ├── caddy/                     (Caddyfile Reverse Proxy, Auto-SSL via Cloudflare)
    ├── pm2/                       (LEGACY/rollback only — production backend runs via Docker Compose)
    ├── livekit/                   (Standalone Sovereign WebRTC Media Server on Port 7880)
    ├── coturn/                    (STUN/TURN Media Relay Server on Port 3478)
    ├── mesh-network/              (WireGuard 10.100.0.x Secure Private VPN Mesh on Port 51820)
    └── scripts/                   (One-Time VPS Hardening setup-vps.sh, replication, staging)
```

---

## 2. Production Purity vs Development Mode Law (Zero Contamination)

### A. Production Purity Law (Strictly Enforced)
1. **Production Isolation:** In production the backend runs as the Docker Compose stack (`api`, `heavy-worker`, `migrate`, `caddy`, `cloudflared`); every frontend is deployed to Cloudflare Workers. PM2 is legacy/rollback only.
2. **Root Gateway Cleanliness:** The root `app/page.tsx` must strictly return the **Headless Backend Gateway Status JSON** in production (`NODE_ENV === 'production'`). Never commit UI components, modal dialogues, or temporary preview hacks to the root or backend.
3. **Database Production Integrity:** The in-memory Mock Database Store is strictly restricted to development/unit-testing environments. In production, queries execute directly against **Neon PostgreSQL** via `DATABASE_URL` (TLS). If the database is unreachable, the system must fail loudly rather than silently corrupting data into memory.
4. **Git Lockfile Integrity:** Never delete or bypass `package-lock.json`. All CI workflows depend on it for deterministic builds.

### B. Development Mode & Frontend Execution Protocol
When developing locally or reviewing a specific frontend application without running other apps:

1. **Running a Single Frontend App Locally:**
   - **Admin only:** `npm run dev:admin` (or `cd frontend/apps/admin && npx next dev -p 3100`) -> opens `http://localhost:3100`
   - **Backend Core API only:** `npm run dev:backend` -> runs Hono server on `http://localhost:3000`

2. **Running the Backend Stack (Docker):**
   ```bash
   # Start the full backend stack (api, heavy-worker, migrate, caddy, cloudflared)
   docker compose up -d --build

   # Follow logs / stop
   docker compose logs -f api
   docker compose down
   ```
   Frontends are developed per app (`npm --prefix frontend/apps/<app> run dev`) and deployed to Cloudflare; they are never started with PM2 on the VPS.

3. **Google AI Studio Web Preview Protocol:**
   - Google AI Studio renders the root preview at `http://localhost:3000/`.
   - When Sir or the developer asks AI Studio to review/preview a specific frontend app (e.g. LMS or Admin):
     - The AI must keep all UI work strictly inside `frontend/apps/<module>/`.
     - Any preview mounting at the root level must be strictly conditioned on `process.env.NODE_ENV !== 'production'` so that production deployments never get contaminated.
     - Always restore clean status before committing to `main`.

---

## 3. Core Architectural Laws — Never Violate

1. **Mandatory Documentation Reading Law (Zero Blind Coding):**
   - **Before proposing, writing, or modifying ANY code**, the AI MUST thoroughly read the relevant `.md` documentation files:
     - Working on a frontend app? Read `frontend/apps/<module>/MODULE_GUIDE.md` and any related `.md` files in that folder.
     - Working on a backend service? Read `backend/docs/<module>.md` (e.g., `auth.md`, `lms.md`, `crm.md`, `books.md`, `subscriptions.md`, `enterprise-migrations.md`, `database-schema.md`).
     - Working on deployment or networking? Read `infrastructure/` documentation.
   - **Strictly No Guesswork:** Guessing schema fields, API parameters, or styling without reading the respective `.md` specification is strictly prohibited.
2. **Pure Backend Scoping:** Strictly zero UI components inside `backend/`.
3. **Zero Cloud Lock-in:** Strictly NO external proprietary third-party managed services (No Vercel, No Supabase Auth, No AWS S3 default SDKs). Everything operates on sovereign self-hosted infrastructure.
4. **Managed Neon PostgreSQL (`DATABASE_URL`):**
   - Production uses a single Neon PostgreSQL database reached over TLS via `DATABASE_URL` (GitHub secret → VPS `.env`, mode 600).
   - The VPS does not host production PostgreSQL; the optional `local-db` compose profile is for deliberate offline/debug use only.
   - Multi-Tenancy: Every operational table MUST include `org_id UUID` with composite B-Tree indexes (`INDEX (org_id, created_at DESC)`).
5. **Additive Database Migrations:** Non-breaking additive migrations only (`ADD COLUMN IF NOT EXISTS`).
6. **Code Modularity Constraint (Rule 12):** No single file in the backend may exceed **250 lines**. Strictly adhere to the Single Responsibility Principle.
7. **Mandatory Real-Time API Documentation & Versioning (`rules/06-code-quality.md` §4 and `rules/27-api-versioning-and-contracts.md`):** Whenever an endpoint is added or modified, update `backend/docs/<module>.md` in the exact same turn with versioned URL, Method, Headers, Request Body, and Success/Error JSON payloads. Classify contract changes as compatible or breaking; reserve internal for non-contract changes with unchanged routes and a rationale. Breaking changes require a new major URL, migration guide, contract tests, and deprecation/sunset plan. Read `backend/docs/api-versioning.md` before API work.
8. **Sovereign In-Database Cross-Module Mesh Law (Rule 09):**
   - Strictly reject Zoho's fragmented, siloed multi-database model with lagging webhooks and duplicate records.
   - All retained modules (Astrology, Vedic-OS, Yagya, and Platform Core) operate on the single Neon PostgreSQL database via zero-copy relational linking and sub-millisecond atomic transactions.
   - Organizations are multi-module (`enabled_modules` in `module_settings`). A user with `role = 'OWNER'` in an organization exercises sovereign ownership across all active modules under that `org_id`.
9. **Universal Single User Identity with Organization-Scoped Roles & Institutional Limits:**
   - Single universal identity in `users` table; roles are strictly scoped per organization in `organization_members` (`uq_org_user`).
   - Educational institutes (`SCHOOL`, `GURUKUL`, `COLLEGE`) enforce statutory single regular school enrollment limit (Default ON, requiring Transfer Certificate / TC), while allowing custom coaching policies.
   - 1-Click Business Organization Provisioning (`POST /api/v1/auth/ensure-business-org`) enables any user (including students) to activate their separate private business workspace where they are `OWNER` with Books/CRM rights, guaranteeing 100% mathematical data isolation from educational organizations.
10. **Billion-Scale Hyper-Tenancy & Performance Guardrails:**
   - Every operational table MUST include `org_id UUID` with composite B-Tree indexes (`INDEX (org_id, created_at DESC)`) to bound RAM search depth to 3-4 hops (~0.1-0.2ms lookup), sustaining billions (अरबों) of records without performance degradation.
   - High-volume transactional tables leverage PostgreSQL Declarative Partitioning (Hash by `org_id` or Range by `created_at`).
   - Heavy compute tasks (PDFs, OCR, bulk exports, AI) are dispatched to the standalone Python FastAPI Heavy Worker (`HTTP 202 Accepted`), preserving primary database availability.
11. **Mandatory Real-Time README.md Synchronization Duty (`rules/08-ai-governance.md` §2.4):**
   - Whenever architectural laws, new modules, major capabilities, or constitutional rules are added, modified, or refactored, the developer/AI MUST immediately update the root `README.md` in the exact same turn to reflect system architecture, active services, and operational guides.

---

## 4. Git & Branching Workflow (Mandatory for all AI Sessions)

1. **Step 0 — Read Assigned `.md` Documentation:** Thoroughly inspect the relevant module's `MODULE_GUIDE.md` or `backend/docs/<module>.md` before doing any work.
2. **No Direct Push to `main`:** All work must be conducted on a feature branch (`feat/<name>`).
3. **Pre-Commit Verification Suite:** Before pushing, always verify:
   ```bash
   npm run ci:check-limits    # Rule 12 (< 250 lines)
   npm run ci:verify-db       # Database Schema Symmetry & Drift
   npm run lint              # ESLint Quality Check
   npx tsc --noEmit          # Root TypeScript Check
   ```
4. **Remote Pull Request & CI Gate:** Push to `system` remote (`NavaSanganakah-Multiventures/nasven-system`) and create a PR. Wait for all GitHub Actions CI checks to be green.
5. **Director Consent:** Only merge after Acharya Pandit Dheerendra Tripathi ("Sir") provides explicit consent.

---

## 5. Communication Protocol

1. **Language:** Always communicate with "Sir" (Acharya Pandit Dheerendra Tripathi) respectfully in **Hindi**.
2. **Code & Schemas:** Write all code, comments, database schemas, `/docs/`, Git branch names, and commit messages strictly in **English**.

---

## 6. Mandatory Frontend Execution Protocol (Rule 25 §4)

Any change under `frontend/` or user-facing `docs/` MUST follow this protocol.
Work is not complete until every step passes.

**Before writing code, the agent MUST:**

1. Read `DESIGN_ARCHITECTURE.md`, `frontend/DESIGN.md`,
   `rules/25-ui-design-system.md`, the target app's `MODULE_GUIDE.md`, and the
   existing `@nasven/ui` tokens/shells/primitives in `frontend/packages/ui`.
2. Load `skills/frontend-ui-engineering` (plus `impeccable`/`oil-ui` for
   visual polish or redesign, `shadcn`/`oh-my-design` for components/tokens).
3. Pick the app's shell and reuse it: marketing sites → **Sovereign Portal Shell**
   (Cloudflare/AWS-clean grid, explicit typography, interactive architecture cards,
   fast CTA); dashboards/apps → **Karya-Kshetra Workspace Shell** (collapsible left
   sidebar, top search + `org_id` workspace switcher, data tables, status badges);
   documentation → **Shastra & Tech Docs Shell** (`frontend/apps/docs`).
   Shared UI MUST be imported from `@nasven/ui` — never hand-roll a new raw
   `<button>`/`<table>` or hex color inside an app (Rule 25 §1).

**After writing code, the agent MUST:**

4. Run the touched app's `npx tsc --noEmit` and `npm run lint` (and `npm run build`
   for app-level changes); fix every error it introduced.
5. Run repo guards: `npm run ci:check-ui-guards`, `npm run ci:check-cowork-guards`,
   `npm run test:cowork`, `npm run build:node`, `npm run ci:check-limits`,
   `npm run ci:check-runtime-purity`,
   `npx tsx backend/scripts/ci/check-frontend-topology.ts`.
6. Visually verify with Playwright MCP (repo-root `.mcp.json`):
   `npx @playwright/mcp@latest` — open the page, check desktop + mobile layouts,
   keyboard/focus behavior, console errors, and responsive widths
   (320 / 768 / 1024 / 1440px). GitHub Actions runs the same guards on every
   push/PR (`.github/workflows/ci.yml`).

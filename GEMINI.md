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
│   ├── shared/database/           (In-Built Local PostgreSQL Schema & Migrations 0001-0015)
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
│   └── apps/                      (120+ Independent Next.js Apps)
│       ├── admin/                 (@nasven/admin - Superadmin Command Console on Port 3100)
│       ├── lms/                   (@nasven/lms - Aditya Anveshan Swadhyay Vedika on Port 3101)
│       ├── crm/                   (@nasven/crm - NASVEN Sovereign CRM on Port 3102)
│       ├── books/                 (@nasven/books - Sovereign Accounting & ERP on Port 3103)
│       ├── astrology/             (@nasven/astrology - Vedic Jyotish & Ephemeris on Port 3104)
│       ├── yagya-ashram/          (@nasven/yagya-ashram - Yagya Ashram Sovereign Portal on Port 3105)
│       └── nasven-site/           (@nasven/nasven-site - Public Landing & Corporate Portal on Port 3001)
│
└── infrastructure/                [Sovereign VPS Engine & High-Availability Mesh]
    ├── caddy/                     (Caddyfile Reverse Proxy, Auto-SSL via Cloudflare)
    ├── pm2/                       (Production Multi-Port Process Ecosystem - ecosystem.config.js)
    ├── livekit/                   (Standalone Sovereign WebRTC Media Server on Port 7880)
    ├── coturn/                    (STUN/TURN Media Relay Server on Port 3478)
    ├── mesh-network/              (WireGuard 10.100.0.x Secure Private VPN Mesh on Port 51820)
    └── scripts/                   (One-Time VPS Hardening setup-vps.sh, replication, staging)
```

---

## 2. Production Purity vs Development Mode Law (Zero Contamination)

### A. Production Purity Law (Strictly Enforced)
1. **Pure Production Isolation:** In production, every frontend application and backend service runs on its dedicated internal port managed by PM2 (`infrastructure/pm2/ecosystem.config.js`) and reverse proxied by Caddy (`infrastructure/caddy/Caddyfile`).
2. **Root Gateway Cleanliness:** The root `app/page.tsx` must strictly return the **Headless Backend Gateway Status JSON** in production (`NODE_ENV === 'production'`). Never commit UI components, modal dialogues, or temporary preview hacks to the root or backend.
3. **Database Production Integrity:** The in-memory Mock Database Store is strictly restricted to development/unit-testing environments. In production mode, queries must execute directly against PostgreSQL on `127.0.0.1:5432`. If the database is unreachable in production, the system must fail loudly rather than silently corrupting data into memory.
4. **Git Lockfile Integrity:** Never delete or bypass `package-lock.json`. All CI workflows depend on it for deterministic builds.

### B. Development Mode & Frontend Execution Protocol
When developing locally or reviewing a specific frontend application without running other apps:

1. **Running a Single Frontend App Locally:**
   - **LMS only:** `npm run dev:lms` (or `cd frontend/apps/lms && npx next dev -p 3101`) -> opens `http://localhost:3101`
   - **CRM only:** `npm run dev:crm` (or `cd frontend/apps/crm && npx next dev -p 3102`) -> opens `http://localhost:3102`
   - **Admin only:** `npm run dev:admin` (or `cd frontend/apps/admin && npx next dev -p 3100`) -> opens `http://localhost:3100`
   - **Backend Core API only:** `npm run dev:backend` -> runs Hono server on `http://localhost:3000`

2. **Running Specific Apps on Linux VPS (PM2):**
   ```bash
   # Start only Core API and LMS (CRM stays off):
   pm2 start infrastructure/pm2/ecosystem.config.js --only "nasven-core-api,nasven-app-lms"

   # Start/Stop any service individually:
   pm2 stop nasven-app-crm
   pm2 start nasven-app-crm
   ```

3. **Google AI Studio Web Preview Protocol:**
   - Google AI Studio renders the root preview at `http://localhost:3000/`.
   - When Sir or the developer asks AI Studio to review/preview a specific frontend app (e.g. LMS or CRM):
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
4. **100% In-Built Local PostgreSQL Database (Zero-Env Architecture):**
   - Single central PostgreSQL running locally on the Linux VPS (`127.0.0.1:5432`).
   - `DATABASE_URL` is completely banned from `.env` and `.env.example`.
   - Multi-Tenancy: Every operational table MUST include `org_id UUID` with composite B-Tree indexes (`INDEX (org_id, created_at DESC)`).
5. **Additive Database Migrations:** Non-breaking additive migrations only (`ADD COLUMN IF NOT EXISTS`).
6. **Code Modularity Constraint (Rule 12):** No single file in the backend may exceed **250 lines**. Strictly adhere to the Single Responsibility Principle.
7. **Mandatory Real-Time API Documentation (Rule 13):** Whenever an endpoint is added or modified, update `backend/docs/<module>.md` in the exact same turn with URL, Method, Headers, Request Body, and Success/Error JSON payloads.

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

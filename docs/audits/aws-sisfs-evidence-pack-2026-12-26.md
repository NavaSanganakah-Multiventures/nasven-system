# NASVEN — AWS Activate & SISFS Evidence Pack (`2026-12-26`)

**Prepared from:** `main` at `935299d3` (refreshed `2026-12-27 IST`; original baseline `2828cf6d` on `2026-12-26 IST`)  
**Legal Entity:** `NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED`  
**Brand:** `NASVEN` | **CIN:** `U62011MP2026OPC087708` | **NIC:** `62011` | **DPIIT:** `DIPP291795` *(verify active status on Startup India dashboard before applying)*  
**Official Contact:** `info@navasanganakah.com` | **Legal Hub:** `https://www.navasanganakah.com/en/legal/`  
**Status:** Internal application-readiness evidence register (`Rule 20 §5`). **Not** a funding approval guarantee, eligibility determination, legal opinion, security certification, or scientific validation claim.

---

## 1. Company & Positioning Summary (Evidence-Based)

- **Primary Identity:** AI and Deep Technology Research & Innovation Company within registered IT/software activities (`MoA / NIC 62011`, `Rule 20 §5`).
- **Continuing Research Pillar:** Vedic Science and Indian Knowledge Systems (IKS) — structured computational astronomy, Sanskrit computational linguistics, and digital knowledge databases. Traditional texts, interpretations, research hypotheses, and empirically validated results are explicitly kept distinct.
- **Commercial Scope:** 100% digital deliverables (software access, computational web/PDF reports, APIs, structured databases, and online educational modules). No donations, charity, `80G`, or physical-goods retail (`Rule 20 §2`).
- **Legacy Boundary:** Retired non-Vedic SaaS modules (`crm`, `books`, `lms`, `desk`, `marketplace`, `portal`, `ai-staff`) remain decommissioned in code (`Rule 20 §4`).

---

## 2. Verified Technical Architecture & Product Catalogue (`main` @ `2828cf6d`)

### Runtime & Infrastructure
- **Frontend Tier:** 12 web apps under `frontend/apps/` (all 12 carry root `MODULE_GUIDE.md`), packaged for Cloudflare Workers (`OpenNext` for Next.js apps; Vite static-assets Worker for `acharypdt-site`). Source map: `scripts/frontend/hostname-for.sh`, `.github/workflows/deploy-frontend.yml`.
- **Backend Tier:** Node.js/TypeScript Hono Core API (`backend/services/core-api/src/index.ts`) + Python FastAPI async heavy worker (`backend/services/heavy-worker/app/main.py`) deployed via Docker Compose behind Caddy & Cloudflare Tunnel on Linux VPS.
- **Database Tier:** Single Neon PostgreSQL database (`DATABASE_URL`), additive numbered migrations (`backend/shared/database/migrations/`), schema symmetry verified in CI (`backend/scripts/ci/verify-database-schema.ts`).
- **Documentation Portal:** `docs.nasven.com` built from `backend/docs/` (`31` canonical Markdown files: `10` retired/archived, `21` explicitly lifecycle-labeled, `0` unlabeled). Automated offline route check: `scripts/docs/check-portal-routes.py` (`5/5` tests OK).

### Retained Product & Platform Capabilities (Lifecycle Honest)
| Area | Status | Code / Test Evidence | Scope Boundary |
|---|---|---|---|
| **Authentication & OIDC SSO** (`account`, `/api/v1/auth`, `/api/v1/oauth`) | `IMPLEMENTED` | `backend/docs/auth.md`, `backend/docs/oauth.md`, `test-auth-endpoints.ts`, `test-oidc-provider.ts` | Live uptime not certified by this file. |
| **Astrology & Ephemeris Engine** (`astrology`, `/api/v1/astrology`, offline Flutter app in separate repo) | `IMPLEMENTED` | `backend/docs/astrology.md`, `test-astrology-*.ts`, `#845`, `#856`, `#858` | Computational research software; optional `ayanamsa`/`observerType`/`calculationMode` added (`#845`) and portable `600×600` inline UTF-8 SVG fixed across web/app (`#856`, `#858`). |
| **VartaLekh Publishing Platform** (`vartalekh`, `/api/v1/vartalekh`) | `IMPLEMENTED` | `backend/docs/vartalekh.md`, `test-vartalekh-*.ts` | Active editorial platform. |
| **Yagya Digital Portal** (`yagya-ashram`, `/api/v1/yagya`) | `IMPLEMENTED` | `backend/docs/yagya.md`, `test-yagya-opc-compliance.ts` | OPC-compliant digital portal; `POST /donations` is `DEPRECATED` (`410 Gone`). |
| **Async Heavy Worker** (`/api/v1/jobs`, `heavy-worker`) | `IMPLEMENTED` | `backend/docs/worker.md`, `test-heavy-worker-pipeline.ts`, `test-job-dispatch.ts` | PDF/report/compute offloading. |
| **Observability & Integrations** (`/metrics`, `/health`, `/live`, `/api/v1/integrations`) | `IMPLEMENTED` | `backend/docs/observability.md`, `backend/docs/integrations.md`, `test-observability-and-webhook-retry.ts` | In-process Prometheus metrics, structured JSON logs. |
| **AI Provider Adapters & Cowork** (`cowork`, `/api/v1/ai`, `/api/v1/cowork`) | `PARTIAL` | `backend/docs/ai-providers.md`, `test-ai-providers.ts`, `test-cowork.ts` | Provider availability depends on configured keys; does not claim proprietary foundation-model ownership or independent benchmarks. |
| **Vedic OS (V-OS)** (`/api/v1/vedic-os`) | `PARTIAL` | `backend/docs/vedic-os.md`, `test-vedic-enterprise-operating-system.ts` | Heuristic/exploratory models per §1; not validated scientific/psychometric measurements. |
| **Backup & Disaster Recovery** (`/api/v1/system`) | `PARTIAL` | `backend/docs/disaster-recovery.md`, `test-backup-and-disaster-recovery.ts` | Live restore drills and measured RTO not yet recorded. |

---

## 3. Quality, Security & Governance Evidence

On recent `main` merges (`#832`–`#836`, `#838`, `#839`), automated GitHub Actions checks covered:
- `API Integration & Regression Test Suite`
- `Database Schema Symmetry & Drift Check`
- `Code Quality & Modularity Guard` (`Rule 12`: `< 250` lines per backend file, `0` violations)
- `Docs Portal Build, Typecheck & Lint`, `Frontend Site Build, Typecheck & Lint`, `Cowork App Build, Typecheck & Lint`
- `CodeQL` / `Analyze (actions, javascript-typescript, python)` and `gitleaks` secret scanning
- Automated AI code review gates (`Kilo Code Review`, `CodeAnt AI`)
- **Caveat:** Passing CI and automated review checks are engineering hygiene evidence, not an independent third-party security audit or penetration test.

---

## 4. Planned Cloud-Credit Workload Justification (AWS Activate)

Production currently runs on a self-hosted Linux VPS (Docker Compose backend), Cloudflare Workers (frontends), and Neon PostgreSQL. If cloud credits are approved under applicable AWS Activate terms, proposed technical uses are strictly tied to verifiable R&D workloads:
1. **Evaluation & Benchmarking:** Reproducible evaluation pipelines for AI provider adapters and Human–AI collaborative workflows (`Natural Intelligence + Artificial Intelligence`).
2. **Structured Knowledge Retrieval (IKS/Sanskrit):** Controlled indexing, embeddings, and retrieval experiments over licensed/open classical corpora with source provenance.
3. **Compute-Heavy Astronomy & Async Pipelines:** Batch ephemeris computation, regression verification, and async report rendering isolated from primary production nodes.
4. **Staging, Reliability & Restore Drills:** Isolated staging workloads and scheduled encrypted backup/restore drills to establish measured RPO/RTO.

*(Program paths recorded in `plan/website-startup-readiness-plan.md`: verify `DIPP291795` Org ID eligibility for Startup India Portfolio tier, or Founders tier fallback under official AWS criteria. No acceptance or credit amount is guaranteed.)*

---

## 5. Seed Fund (SISFS) & External Review Readiness Gaps

Repository evidence alone does **not** prove market traction, financial readiness, or grant eligibility. Before submitting to SISFS / incubators / investors, the Director must prepare and verify outside Git:
1. **Customer & Market Evidence:** Named target segment, problem interviews, pilot usage/retention metrics, pricing validation, and unit economics (never invent traction).
2. **Corporate & Legal Sign-Off (`D1–D6` in `plan/website-startup-readiness-plan.md`):**
   - Confirm active `DIPP291795` recognition certificate on Startup India portal.
   - Confirm canonical registered-office wording, Terms jurisdiction (`D1`), liability cap (`D2`), effective dates/retention (`D3`), Grievance Officer contact details (`D4`), and conditional physical-media wording in `navasanganakah-site/lib/legal/{refund,shipping}.ts`.
3. **Financial & Use-of-Funds Pack:** Current budget, runway, milestone-linked fund allocation (PoC/R&D, security, infra, pilot onboarding), and CS/CA confirmation of companion NIC/SAC mappings (`Rule 20 §2.5`).
4. **Engineering Follow-Ups Status (Refreshed `2026-12-27`):**
   - **Partial (`#841`, `#850`, `#854`):** Explicit `eslint: { ignoreDuringBuilds: false }` is set in `7` frontend apps (`account`, `admin`, `astrology`, `client-portal`, `cowork`, `nasven-site`, `vartalekh`, with `admin` carrying temporary `react-hooks/set-state-in-effect: "warn"` pending refactor). Four apps (`consult`, `docs`, `navasanganakah-site`, `yagya-ashram`) omit an explicit `eslint` block, and root `next.config.ts` still sets `ignoreDuringBuilds: true`.
   - **Done (`#837`, `#843`, `#844`):** DNS-pinned HTTPS transport with wall-clock deadline and remote MCP Streamable HTTP/SSE pinning merged.
   - **Done (`#846`, `#849`, `#855`):** Dependabot reduced to `1` moderate alert (`#234`, `quill` in `vartalekh`; `0` critical, `0` high); controller security regressions added to blocking CI.
   - **Still Open:** Transition `Content-Security-Policy-Report-Only` to enforcing CSP after reviewing live violation reports; execute and document a dated backup/restore drill to measure actual RTO/RPO.
   - **Companion Pack:** See `docs/audits/oracle-cloud-startup-evidence-pack-2026-12-27.md` for the non-duplicative Oracle Cloud (`OCI Always Free`) startup application plan and current cloud posture (`AWS Pay-As-You-Go` on existing credits).

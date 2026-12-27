# NASVEN — Oracle Cloud Startup (`OCI`) Application Evidence Pack (`2026-12-27`)

**Prepared from:** `main` at `935299d3` (2026-12-27 IST)  
**Legal Entity:** `NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED`  
**Brand:** `NASVEN` | **CIN:** `U62011MP2026OPC087708` | **NIC:** `62011` | **DPIIT:** `DIPP291795` *(verify active status on Startup India dashboard before applying)*  
**Official Contact:** `info@navasanganakah.com` | **Portals:** `https://www.nasven.com` · `https://www.navasanganakah.com/en/legal/`  
**Official Oracle Portal:** `https://www.oracle.com/cloud/startups/` *(Oracle Startup Growth Engine)*  
**Status:** Internal application-readiness evidence register (`Rule 20 §5`). **Not** a funding/credit approval guarantee, eligibility determination, legal opinion, or security certification. Contains zero personal birth details, tenancy OCIDs, IP addresses, or secrets.

---

## 1. Current Cloud Account Posture (Director-Confirmed, `2026-12-27`)

| Cloud | Current Account Status | Implications for Startup Programs |
|---|---|---|
| **Oracle Cloud (`OCI`)** | Strictly **`Always Free`** *(not `PAYG`)* | No existing paid enterprise OCI commitment. Verify tenancy email (`info@navasanganakah.com` vs personal) and read Oracle's exact enrollment instructions **before** upgrading to `PAYG`. |
| **AWS** | **`Pay-As-You-Go`** *(currently running on existing credits)* | Meets AWS Activate's Paid-plan requirement (`plan/website-startup-readiness-plan.md §0`). Calendar existing credit expiry and verify prior Activate redemption history before applying. |

> **Cost-Control Guardrail:** Immediately upon any card verification or `PAYG` upgrade, configure a low-threshold **OCI Budget Alert** (and verify AWS Billing Alerts) so trial/credit expiry cannot create unexpected charges.

---

## 2. Program Context & Honest Readiness Notes

- **Oracle Program Shift:** Oracle transitioned the classic global "Oracle for Startups" track into the **Oracle Startup Growth Engine** framework (integrated with Oracle PartnerNetwork / regional intake; verify current live terms at `https://www.oracle.com/cloud/startups/` before submitting).
- **Entity Fit (`OPC` + Bootstrapped):** An Indian `OPC` is a legally registered corporate entity (`Companies Act`), and bootstrapped startups can apply under reported program frameworks — **however**, Oracle's due diligence (including public web/company databases) scrutinizes **validated product maturity, live websites, corporate domain email, and real customer/pilot traction**, not incorporation alone.
- **No Unsubstantiated Claims:** Do not fabricate VC backing, revenue, customer counts, or proprietary foundation-model ownership (`Rule 20 §5`). Clearly distinguish `IMPLEMENTED`, `PARTIAL`, and `PLANNED` capabilities.

---

## 3. Verified Technical Evidence & Active Oracle Footprint (`main` @ `935299d3`)

### Existing Oracle VPS Footprint (in Repo)
- `.github/workflows/deploy-cowork.yml` deploys **Cowork LangGraph** (`backend/services/heavy-worker/langgraph_cowork`) to the Oracle VPS via `docker-compose.yml` + `docker-compose.oracle.yml`.
- Port `2024` is restricted via Oracle Security List to the primary backend VPS IP only (zero public exposure).
- Remote MCP / SSRF egress pinning (`#837`, `#843`, `#844`) and OpenCode session/error classification (`#842`) are merged on `main`.

### Retained Production & Platform Components (Companion Evidence)
- **Backend Core API + Heavy Worker:** Node.js/TypeScript Hono API + Python FastAPI async worker on Linux VPS (`Docker Compose`, Caddy, Cloudflare Tunnel) + single **Neon PostgreSQL** database (`DATABASE_URL`).
- **Frontends:** 12 web apps under `frontend/apps/` deployed to Cloudflare Workers (`OpenNext`), with explicit `ignoreDuringBuilds: false` in `7` apps (`account`, `admin`, `astrology`, `client-portal`, `cowork`, `nasven-site`, `vartalekh` — `#841`, `#850`, `#854`), no explicit `eslint` block in `4` (`consult`, `docs`, `navasanganakah-site`, `yagya-ashram`), and root `next.config.ts` still setting `ignoreDuringBuilds: true`.
- **Security & CI Hygiene:** Controller error redaction (`#848`, `#851`, `#852`, `#853`), blocking security regression tests in CI (`#855`), `CodeQL`, `gitleaks`, and `1` open moderate Dependabot alert (`#234` — `quill` in `vartalekh`; `0` critical, `0` high).
- **Astrology & Publishing:** Portable inline-styled `600×600` UTF-8 Kundli SVG (`#856`) + Flutter online app companion `v0.7.1+8` (`#858`), `varga`/chart frame parity (`#845`), `VartaLekh`, and OPC-compliant `Yagya` portal (`410 Gone` on deprecated donations route).
- **Canonical Docs:** `docs.nasven.com` from `backend/docs/` (`31` files, `0` unlabeled, `0` mojibake) + `docs/audits/aws-sisfs-evidence-pack-2026-12-26.md`.

---

## 4. Proposed OCI Workload Plan (Non-Duplicative with AWS)

Keep **one consistent technical story** across both Oracle and AWS applications:

| Cloud | Honest Workload Allocation (R&D + Staging) |
|---|---|
| **Oracle Cloud (`OCI`)** | 1. **Cowork LangGraph Runtime:** Isolated human–AI workflow orchestration and MCP tool-approval service.<br>2. **Async Heavy Worker (`heavy-worker`):** Offloaded PDF generation, OCR, and computational astronomy batch jobs.<br>3. **India Regional Staging (`Mumbai`/`Hyderabad`):** Low-latency ARM/compute testing and non-production QA environments. |
| **AWS (`Activate`)** | AI provider evaluation & benchmarking, encrypted off-site backup/restore drills (measured RTO/RPO), and isolated batch ephemeris regression runs. |

---

## 5. Pre-Submission Checklist (Director Action Outside Git)

- [ ] Verify active `DIPP291795` recognition status on `startupindia.gov.in`.
- [ ] Confirm which email owns the existing **Oracle Always Free** tenancy (`info@navasanganakah.com` preferred for corporate applications).
- [ ] Check live program terms at `https://www.oracle.com/cloud/startups/` before upgrading `Always Free` → `PAYG`.
- [ ] Assemble real non-Git evidence: active user/pilot metrics, pricing rationale, problem interviews, and current revenue/budget summary (never invent traction).
- [ ] Complete corporate/legal owner decisions `D1–D6` (`plan/website-startup-readiness-plan.md`) and CS/CA confirmation of companion NIC/SAC codes (`Rule 20 §2.5`).
- [ ] Test live `Cowork` OpenCode provider with an API-enabled paid/Go model (or verify `AI_PROVIDER_CALL_FAILED` logs if failing).
- [ ] Configure **OCI Budget Alert** immediately upon any paid/card activation.

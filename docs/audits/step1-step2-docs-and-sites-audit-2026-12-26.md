# Step 1 & Step 2 Audit — Documentation Alignment & Public Websites (`2026-12-26`)

**Audited base:** `main` at `2db29cea` (2026-12-26 IST)  
**Scope:** Step 1 (documentation drift cleanup) and Step 2 (fresh `Rule 20 §5`, `Rule 22`, and `Rule 25` audit of `nasven-site` and `navasanganakah-site`).  
**Status:** Evidence-backed baseline & bounded fixes; not a legal opinion, security certification, or funding-eligibility guarantee.

## 1. Open PR Coordination (No Overlap)

The following PRs were open when this branch was created and were intentionally **not** modified here:
- `#833` — `docs(portal): clarify repository Markdown publication timing` (`backend/docs/index.md`)
- `#834` — `docs(audit): record dated module-guide inventory follow-up` (`docs/audits/phase-0-module-documentation-mapping.md`, `docs/audits/phase-0-web-app-evidence.md`)
- `#835` — `feat(docs): add offline portal source-route integrity check` (`scripts/docs/check-portal-routes.py`, `scripts/docs/test-check-portal-routes.py`)
- Separate remote branch `origin/docs/astrology-repair-utf8-20261226` addresses UTF-8 mojibake in `backend/docs/astrology.md`.

## 2. Step 1 Findings — Documentation & Config Alignment

### Verified Progress Since Earlier Phase 0 Audits
- **All 12 web apps** under `frontend/apps/` now have a root `MODULE_GUIDE.md` (`account`, `acharypdt-site`, `admin`, `astrology`, `client-portal`, `consult`, `cowork`, `docs`, `nasven-site`, `navasanganakah-site`, `vartalekh`, `yagya-ashram`).
- `frontend/apps/navasanganakah-site/dictionaries/en.json` and `hi.json` have exact key parity (`89` keys each, `0` missing in either locale).

### Fixed in This PR
| File | Verified Finding | Resolution |
|---|---|---|
| `frontend/apps/navasanganakah-site/.env.example` | Still documented obsolete VPS `PORT=3000`, dead `/api/ai/generate` (`GEMINI_API_KEY`), dead `/api/contact` (`GMAIL_*`), and legacy backend/deploy secrets (`JWT_SECRET`, `RAZORPAY_*`, `INFOBIP_*`, `CLOUDFLARE_*`), contradicting `MODULE_GUIDE.md` and `Rules 07/18/19`. | Replaced with minimal `APP_URL` example and explicit note pointing to Core API `POST /api/v1/public/inquiry`. |
| `frontend/apps/navasanganakah-site/MODULE_GUIDE.md` | §3 Legal pages table listed 5 routes and omitted `app-privacy`, even though `lib/legal/registry.ts` and `app/[lang]/page-client.tsx` publish all 6. | Added `/[lang]/legal/app-privacy` row. |
| `backend/docs/plivo.md` | Described `/api/v1/marketplace/plivo` and `/api/v1/crm/contacts` ("CRM, LMS, Desk, and Admissions") with no active Plivo route code in `backend/services/core-api/src` (only a fixture comment in `system/org-hygiene.ts`). | Added explicit `RETIRED / HISTORICAL — Phase D3` banner preserving the original body. |

### Canonical Docs Inventory (`backend/docs/`, 31 total = 10 + 7 + 14)
At `2db29cea` (after adding the retired banner to `plivo.md` in this PR):
- **Retired / archived (10):** `ai-staff.md`, `books.md`, `crm.md`, `desk.md`, `lms.md`, `marketplace.md`, `plivo.md`, `portal.md`, `portal-verification-2026-11-17.md`, `supabase-integration.md`.
- **Explicit `Status` / lifecycle markers (7):** `ai-system-prompt.md` (file-level `IMPLEMENTED`), `astrology.md` (section-level at line 561), `auth.md` (section-level at line 17), `mobile-sync.md` (line 5 `IMPLEMENTED`/`PLANNED`), `oauth.md` (file-level `IMPLEMENTED`), `storage.md` (line 5 `IMPLEMENTED`), `subscriptions.md` (section-level at line 20).
- **No explicit file-level lifecycle header (14):** `ai-providers.md`, `architecture-roadmap.md` (line 12 is a policy/evidence note, not a lifecycle label), `database-schema.md`, `disaster-recovery.md`, `enterprise-migrations.md`, `index.md` (PR `#833`), `integrations.md`, `observability.md`, `panel.md`, `public.md`, `vartalekh.md`, `vedic-os.md`, `worker.md`, `yagya.md` (endpoint-table status at line 15, no file-level lifecycle header).

These 14 files require individual source-to-doc semantic verification before assigning lifecycle headers.

## 3. Step 2 Findings — Public Websites (`nasven-site` & `navasanganakah-site`)

### Fixed in This PR
| File | Verified Finding | Resolution |
|---|---|---|
| `frontend/apps/nasven-site/components/ecosystemData.ts` | Spelling typo `gocahr` (lines 19, 23). Yagya Ashram card framed visitors as `"devotees"` and `"public-interest portal for the ashram"` instead of the `Rule 20 §2.4` OPC `NIC 62011` digital portal scope. | Corrected `gocahr` → `gochar`; updated Yagya Ashram copy to structured digital portal / educational reference wording. |
| `frontend/apps/nasven-site/components/ArchitectureSection.tsx` | Tab titles (`Distributed Serverless Compute`, `Distributed Relational Database`) contradicted the actual stack described in lines 34–57 (`Cloudflare Workers + Docker VPS`, single `Neon PostgreSQL`). SSO detail (line 79) referenced retired `"educational, social, and cloud platforms"` (`Rule 20 §4`). | Aligned tab labels to `Cloudflare Workers + VPS API` and `Managed PostgreSQL (Neon)`, and changed RBAC line to `across retained NASVEN platforms`. |

### Verified Already Resolved (No Change Needed)
- `nasven-site`: zero `[CONFIRM:` or `Draft v0` strings found; `GLOBAL_FOOTER_DISCLAIMER`, `RESEARCH_OUTPUT_NOTICE`, `ABOUT_NASVEN`, `CIN`, `DIPP291795`, `info@navasanganakah.com`, and `opengraph-image.tsx` are wired; recent positioning PRs (`#777`, `#783`, `#784`, `#818`, `#824`) are merged on `main`.
- `navasanganakah-site`: `GLOBAL_FOOTER_DISCLAIMER` (`page-client.tsx:990`), `RESEARCH_OUTPUT_NOTICE` (`page-client.tsx:699`), `CIN`, `DIPP291795`, `info@navasanganakah.com`, `#about` anchor (`page-client.tsx:302`), `#products` anchor (`page-client.tsx:399`), and all 6 bilingual legal routes are present.

### Deferred Follow-Ups (Require Separate Verification or Director Decision)
1. **`nasven-site/next.config.ts:8`:** `eslint: { ignoreDuringBuilds: true }` remains enabled; run full `nasven-site` ESLint before turning it off in a dedicated PR.
2. **`navasanganakah-site/lib/legal/refund.ts:47` & `shipping.ts:47,56`:** Conditional `"if physical media is ever offered"` language exists; leave legal copy unchanged until Director/CS-CA confirms exact wording (`Rule 20 §2.1`).
3. **`nasven-site` / `navasanganakah-site` CSP:** Both currently ship `Content-Security-Policy-Report-Only`; transition to enforcing CSP only after reviewing live violation reports.
4. **Startup/Credit Readiness (`AWS Activate` / `SISFS`):** Confirm active `DIPP291795` status, resolve open owner decisions `D1–D6` in `plan/website-startup-readiness-plan.md`, and assemble dated product/AI evaluation evidence. No program approval or eligibility is guaranteed by repository changes.
5. **Astrology Engine Precision Note (Non-blocking):** Cross-checking a sample calculation locally showed a `~0.23°` Moon longitude difference between `astro.service.ts` (geocentric default) and `varga.service.ts` (topocentric path). Track separately under `astrology` parity tests.

# Non-Vedic Module & Database Decommissioning Plan (Phases D1–D4)

**Company:** `NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED` | **Brand:** `NASVEN`  
**CIN:** `U62011MP2026OPC087708` | **NIC Code:** `62011` | **DPIIT:** `DIPP291795`  
**Director & Founder:** Acharya Pandit Dheerendra Tripathi ("Sir")  
**Overall Execution Status (`Rule 06 §4.5`):** **PARTIAL** — `D0` rules alignment, `D1` application decoupling, `D2` frontend removal, and `D3` non-Vedic backend module removal are complete; `D4` audited schema retirement is `PLANNED`. No schema table has been dropped yet.  
**Rollback for this Plan:** Single `git revert`; zero runtime or schema effect until individual PRs D1–D4 execute.

> **Naming note:** `D0–D4` are decommissioning-phase labels only. They have **no relation to Cloudflare D1**. NASVEN uses **Neon PostgreSQL exclusively** (Hyperdrive on Cloudflare Workers, local PostgreSQL on the VPS); Cloudflare D1 is not a dependency and is forbidden under `Rule 18`.

---

## 1. Target Architecture After Completion

- **Retained Vedic / IKS Suite:** `frontend/apps/{astrology,yagya-ashram}`, `mobile/apps/astrology_offline`, and `backend/services/core-api/src/modules/{astrology,vedic-os,yagya,mobile}`.
- **Retained Corporate & Platform Core:** `frontend/apps/{navasanganakah-site,nasven-site,admin,account}`, and `backend/services/core-api/src/modules/{auth,storage,payments,subscriptions,hosting,public,settings,system,jobs,integrations,ai}`.
- **Retired Non-Vedic SaaS Surfaces (`D1–D4`):**
  - *Frontend Apps (6):* `crm`, `books`, `lms`, `desk`, `marketplace`, `portal`.
  - *Backend Modules (10):* `crm`, `books`, `lms`, `desk`, `marketplace`, `calls`, `social`, `marketing`, `portal`, `ai-staff`.

---

## 2. Gradual Execution Order (Strict Rule 14 §9.3 Sizing: <= 8 Files / PR)

### Phase D0 — Supporting Rules Sync (`IMPLEMENTED` via `#301`, `#302`, `#303`)
- Aligned supporting rules (`02-security.md`, `03-infrastructure-vps.md`, `10-hyper-scale-performance.md`, `11-disaster-recovery.md`, `12-vedic-enterprise-operating-system.md`, `15-observability.md`, `17-sovereign-offline-mobile-sync.md`) with retired SaaS boundaries; codified permanent coding guardrails in `08-ai-governance.md` and added explicit deprecation notices inside `13`, `14`, and `16`.

### Phase D1 — Mandatory Application Decoupling (`IMPLEMENTED`)
All retained production modules are decoupled from non-Vedic tables, and the LMS query emulation in the mock DB was retired alongside the LMS module in D3. The orphaned admin portal helper files were deleted in D2.
Sever all active imports and SQL dependencies inside retained modules so Vedic and Core services stand completely independent:
1. **Auth (`IMPLEMENTED`):** Registration inserts into `lms_student_profiles` / `lms_gamification_profiles` and the `lms_scholar_register` eligibility query were removed in `auth.service.ts` and `institutional-policy.service.ts`. Core Auth now touches only `users`, `organizations`, `workspaces`, `organization_members`, `user_sessions`, and the Vedic `astrology_api_keys` extension on Neon PostgreSQL.
2. **Astrology Consultations (`IMPLEMENTED`):** `consultations.service.ts` no longer calls CRM sync or writes `crm_contact_id`, and `consultations.notify.ts` no longer reads or writes `crm_contacts`. Client name, phone, email, birth details, topic and notes stay directly on `astrology_appointments`; the legacy column remains nullable until the `D4` safe-drop.
3. **Subscriptions & Payments:**
   - **Billing (`IMPLEMENTED`):** Subscription receipts now write to the Core `billing_invoices` table (migration `0058_core_billing_invoices.sql`) instead of `books_invoices`; historical subscription receipts are copied idempotently. Neon PostgreSQL only — no Cloudflare D1.
   - **Quotas (`IMPLEMENTED`):** `quota.service.ts` now counts only `organization_members` (`max_users`); `getMyEntitlements` no longer reads `lms_courses` / `lms_scholar_register` and returns the retiring LMS keys as unlimited compatibility shims; the unused `quotaGuard` middleware was removed; the LMS create endpoints no longer call quota enforcement. The plan-catalog scope vocabulary was rebranded to the Vedic catalog in D2 (migration `0059`).
4. **Mobile Sync (`backend` + `mobile/apps/astrology_offline`):**
   - **Backend (`IMPLEMENTED`):** `crm_offline`, `books_offline`, `crm_contacts`, `crm_deals`, and `books_invoices` were removed from the allowed apps/tables; the CRM auto-link (`upsertCrmContactFromClient`, `splitClientName`, `crm_contact_id` writes) is gone and `mobile-sync.crm.ts` became `mobile-sync.audit.ts` (audit writer only). Synced clients stay in `mobile_sync_records` with `crm_contact_id = NULL`.
   - **Mobile app (`IMPLEMENTED`):** `crm_repository.dart` is now `consultation_client_repository.dart` (`test/crm_test.dart` -> `test/consultation_client_test.dart`), all call sites use neutral repository naming, and the `books_invoices` special-casing is gone from `sqlite_sync_queue.dart`.
5. **Vedic OS & Core Mesh:**
   - **Vastu (`IMPLEMENTED`):** `vedic-os/vastu.service.ts` no longer reads `books_invoices` or `desk_tickets`; its financial and stress analytics now derive from `astrology_appointments`, and the admin labels no longer mention Books/Desk.
   - **Event dispatcher (`IMPLEMENTED`):** `core/events/event.dispatcher.ts` no longer imports `ai-staff` or executes policies; it drains the transactional outbox so the queue stays clean until the producers retire in D3. A deprecated `nasven_ai_policy_runs_total` alias keeps external dashboards from going blank until D3.
   - **Contact resolver (`IMPLEMENTED`):** `core/mesh/contact-resolver.ts` no longer queries `crm_contacts`; it keeps only the pure `isUuid` / `asContactId` guards, and the retiring Desk/LMS/Plivo callers link an explicit UUID only.
   - **Integrations webhook (`IMPLEMENTED`):** `integrations/incoming-webhook.controller.ts` writes only to `organization_webhook_logs`; it no longer inserts into `crm_contacts` or `desk_tickets`.
   - **Mock DB (`IMPLEMENTED`, D3):** LMS query emulation (`JOIN LMS_COURSES`, live classroom/whiteboard/course counters, LMS `ON CONFLICT` table keys) was removed from `mock-store.ts` when the LMS module retired.
   - **Admin panels:** `ai-staff` copilot panel removed (`IMPLEMENTED`); the `portal` panel route/view and host mode are removed (`IMPLEMENTED`), and the orphaned `views/portal/*` helper files are deleted (`IMPLEMENTED`).

### Phase D2 — Frontend Apps & Infrastructure Removal (`IMPLEMENTED`)
1. Delete `frontend/apps/{crm,books,lms,desk,marketplace,portal}` across scoped small PRs (`<= 400 lines` review batches or structured directory removal PRs).
   - `marketplace` (`IMPLEMENTED`): app folder, `dev:marketplace` script and PM2 process removed.
   - `portal` (`IMPLEMENTED`): app folder, `dev:portal` script and PM2 process removed.
   - `crm` + `desk` (`IMPLEMENTED`): app folders, `dev:crm` script, PM2 process and Caddy site removed.
   - `lms` (`IMPLEMENTED`): app folder, `dev:lms` script, PM2 process and Caddy site removed; corporate-site and admin references now point to `account.nasven.com`.
   - `books` (`IMPLEMENTED`): app folder, `dev:books` script, PM2 process, Caddy site, dependabot directory and CI audit hook removed; corporate-site product card, account copy and worker docs updated.
2. `test:portal-*` npm aliases (`IMPLEMENTED`): removed from `package.json`; the backend portal tests stay until D3 and CI invokes them directly.
3. Orphaned `frontend/apps/admin/components/admin/views/portal/*` helpers (`IMPLEMENTED`): deleted (the panel itself was removed in D1).
4. Plan-catalog rebrand (`IMPLEMENTED`): migration `0059_vedic_plan_catalog.sql` installs the six-plan Vedic catalog, rebrands the existing free/master rows in place, deactivates the legacy LMS paid plans, and changes the default scope to `ALL_IN_ONE`; backend feature gates, quota fallback, integration tests, sandbox mock seeds, API/schema docs and the admin console scope/feature vocabulary are updated.

### Phase D3 — Backend Modules, Routes & Legacy Tests Removal (`IMPLEMENTED`)
1. Retire `calls`, `social`, `marketing` (`IMPLEMENTED`): routers unmounted from `backend/services/core-api/src/index.ts`, the three module folders deleted, `runtime-purity-baseline.json` cleaned, and `backend/tests/test-suite-expansion.sh` reduced to the retained AI suite.
2. Retire `desk` (`IMPLEMENTED`): unmounted `deskRouter` from `backend/services/core-api/src/index.ts`, deleted all 5 `modules/desk/*` files, removed `/api/v1/desk` calls from `test-all-endpoints.sh`, `test-crm-deals-and-desk-sla.ts`, and `test-sovereign-cross-module-mesh.ts`, and marked `backend/docs/desk.md` retired.
3. Retire `crm` (`IMPLEMENTED`): unmounted `crmRouter` from `backend/services/core-api/src/index.ts`, deleted all 9 `modules/crm/*` files, updated `test-all-endpoints.sh` (`TEST 2` unauth guard -> `/api/v1/subscriptions/my-entitlements`, removed CRM CRUD test), removed `CrmProfile360Service` usage from `test-ai-copilot-and-universal-mesh.ts` and `test-books-crm-sync-and-plivo-ui.ts`, deleted obsolete CRM test suites (`test-crm-360-and-deals.ts`, `test-crm-deals-and-desk-sla.ts`, `test-sovereign-cross-module-mesh.ts`), cleaned `vps-verify-sync.ts` and `README.md`, and marked `backend/docs/crm.md` retired.
4. Retire `books` (`IMPLEMENTED`): unmounted `booksRouter` from `backend/services/core-api/src/index.ts`, deleted all 9 `modules/books/*` files, removed `/api/v1/books` calls from `test-all-endpoints.sh` (`TEST 9`) and `vps-verify-sync.ts`, updated `test-ai-copilot-and-universal-mesh.ts` (removed `BooksCustomersService` assertions) and `test-org-scoped-roles-and-limits.ts` (moved RBAC checks to `/api/v1/vedic-os/vastu/zones`), deleted obsolete books test suites (`test-books-crm-sync-and-plivo-ui.ts`, `test-books-cross-module-mesh.ts`, `test-books-payments-and-pdf.ts`), updated `README.md`, and marked `backend/docs/books.md` retired.
5. Retire `marketplace` (`IMPLEMENTED`): unmounted `marketplaceRouter` from `backend/services/core-api/src/index.ts`, deleted all 14 `modules/marketplace/*` files (including Plivo/WhatsApp/Arattai providers), updated `test-ai-copilot-guards.ts` to import `asContactId` directly from `core/mesh/contact-resolver`, deleted `test-marketplace-and-extensions.ts` and `test-plivo-telephony.ts`, cleaned `README.md`, and marked `backend/docs/marketplace.md` retired.
6. Retire `lms` (`IMPLEMENTED`): unmounted `lmsRouter` from `backend/services/core-api/src/index.ts`, deleted all 16 `modules/lms/*` files, cleaned LMS query/conflict emulation from `mock-store.ts`, removed `/api/v1/lms` checks from `test-all-endpoints.sh` (`TEST 11`), `test-live-domain.ts`, and `vps-verify-sync.ts`, deleted all 8 LMS/school/whiteboard test suites (`test-live-lms.ts`, `test-live-vedika-and-whiteboard.ts`, `test-live-whiteboard.ts`, `test-lms-comprehensive.sh`, `test-lms-endpoints.ts`, `test-lms-live-classroom.ts`, `test-marketplace-and-school.ts`, `test-school-scholar-and-tc.ts`), removed LMS test steps from `.github/workflows/ci.yml` and `.github/workflows/deploy-vps.yml`, and marked `backend/docs/lms.md` retired.
7. Retire `portal` (`IMPLEMENTED`): unmounted `portalRouter` from `backend/services/core-api/src/index.ts`, deleted all 39 `modules/portal/*` files and 9 portal test suites (`test-live-portal-apis-and-ui.ts`, `test-portal-*`), removed the 3 portal test steps from `.github/workflows/ci.yml`, removed the 3 `modules/portal/*` entries from `backend/scripts/ci/runtime-purity-baseline.json`, and marked `backend/docs/portal.md` and `backend/docs/portal-verification-2026-11-17.md` retired.
8. Retire `ai-staff` (`IMPLEMENTED`): unmounted `aiStaffRouter` from `backend/services/core-api/src/index.ts`, deleted all 28 `modules/ai-staff/*` files and all 6 AI-Staff/Copilot test suites (`test-ai-copilot-and-universal-mesh.ts`, `test-ai-copilot-guards.ts`, `test-ai-copilot-planner.ts`, `test-ai-staff-approvals.ts`, `test-ai-staff-dispatch.ts`, `test-ai-staff-foundation.ts`), removed the 5 AI-Staff/Copilot CI jobs from `.github/workflows/ci.yml` and script aliases from `package.json`, removed the deprecated `nasven_ai_policy_runs_total` metric alias from `core/events/event.dispatcher.ts`, cleaned `README.md`, and marked `backend/docs/ai-staff.md` retired. Phase D3 module retirement is complete; Phase D4 database table retirement is next.

### Phase D4 — Controlled Database Cleanup (`PLANNED`, `Rule 04 §7`)
1. Verify zero references remain across `backend/services/core-api/src` and `mobile/apps/astrology_offline`.
2. Capture a pre-drop `pg_dump` backup snapshot on R2 (`Rule 11`) before executing against Neon/VPS production.
3. Land numbered drop migration (`00NN_retire_non_vedic_tables.sql`) removing `crm_*`, `books_*`, `lms_*`, `desk_*`, `marketplace_*`, `extension_activity_logs`, `portal_*`, `agent_*`, `approval_requests`, `ai_chat_*`, `messaging_*` (leaving `0001–0059` untouched).
4. Synchronize `backend/shared/database/schema.sql`, `indexes.sql`, and `backend/scripts/ci/verify-database-schema.ts` in the exact same PR and confirm fresh-install + `ci:verify-db` pass. Finally archive retired rules `13`, `14`, and `16`.

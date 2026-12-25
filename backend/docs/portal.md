---
title: "Archived: Legacy Client Portal API"
description: "Historical Phase D3/D4 record. The legacy module was retired; this is not a current product or API contract."
---

> **STATUS: DEPRECATED / REMOVED IN PHASE D3** — The `/api/v1/portal` Client Portal backend module (`modules/portal/*`) was decommissioned under Constitutional Rule 20 (`Vedic / IKS + Core Platform` focus). Retained strictly as historical API/schema reference after Phase D4 table retirement.
> **Phase D4:** all non-Vedic tables referenced here were dropped by migration `0060_retire_non_vedic_tables.sql`; this document is historical reference only.
> **Successor (live):** the current client portal is `frontend/apps/client-portal` (`client.nasven.com`), backed by `modules/client-work` (`/api/v1/client-work/portal/*`); central admin UI is `ClientsView` in `frontend/apps/admin`. Everything below describes the retired `/api/v1/portal` module only.

# Client Portal — Module Guide & API

**Module:** `backend/services/core-api/src/modules/portal/`
**Rules (historical):** `rules/archive/16-client-portal.md` (archived in D4), Rule 04, 07, 10, 15
**Blueprint:** `NASVEN-ARCH-PORTAL-v2.0` (Director-approved, 11 November 2026)
**Mounted at:** `/api/v1/portal`
**Access:** Dual-mode RBAC (`authMiddleware` + `portalRbacMiddleware`): Superadmin can act across all clients (?orgId=...); Client Organization OWNER/ADMIN is mathematically scoped to their own `orgId`. Offboard is strictly Director/Superadmin Human-Only.

> Status (13 Nov 2026, Rule 16 v3.0): **PARTIAL — honest by construction.**
> IMPLEMENTED: AES-256-GCM vault, GitHub App connector, Cloudflare Pages connector, projects engine,
> project management (tasks/milestones/issues/timelogs), audit log, human-only offboarding, dual-mode RBAC.
> **SIMULATED:** every DEPLOY / MIGRATE / BACKUP trigger. The execution plane (queue + worker + adapters,
> Rule 17 §5) is not wired, so a trigger records status `SIMULATED` and says so in the log, the `error`
> field and the audit trail (`PORTAL_*_SIMULATED`). Nothing is marked `COMPLETED` by this module.
> PLANNED: provider adapters for Vercel, Firebase, Supabase, GitHub Pages, Catalyst and Cloudflare Workers;
> `cloud.nasven.com` hosting panel; project requests, quotes and payments on the client portal.
>
> **Verified 17 Nov 2026 (P0):** what the code enforces versus what it only claims is recorded in
> [`portal-verification-2026-11-17.md`](./portal-verification-2026-11-17.md) — including client write
> permissions (G1), audit coverage (G2) and the corrected SIMULATED deploy/backup buttons (G3).

---

## 1. What exists today (IMPLEMENTED)

| File | Responsibility |
| ---- | -------------- |
| `portal.types.ts` | Provider/target unions, connection, project & run public shapes, response-safe projections |
| `portal.auth.ts` | Dual-mode RBAC & tenant scoping helper (Superadmin cross-tenant vs Client owner self-service) |
| `portal.crypto.service.ts` | AES-256-GCM encrypt/decrypt, per-row IV, `key_version` rotation, response-safe description |
| `portal.connections.service.ts` | Vault CRUD: list, get, connect/upsert, reveal (internal), markVerified, revoke (shredding) |
| `portal.github.service.ts` | GitHub App: installation verification, on-demand 1-hour installation tokens, app fingerprint |
| `portal.cloudflare.service.ts` | Cloudflare connector: token verify, accounts list, Pages project provisioning, custom domains |
| `portal.projects.service.ts` | Project lifecycle: one-job project creation (Pages/VPS), list, get, delete with audit logging |
| `portal.projects.controller.ts` | HTTP surface for client projects under `/api/v1/portal/projects` |
| `portal.runs.service.ts` | Runs execution pipeline: triggerDeploy, triggerMigrate, triggerBackup, listRuns, getRun |
| `portal.runs.controller.ts` | HTTP surface for runs under `/api/v1/portal/runs` and `/projects/:id/*` |
| `portal.integrations.service.ts` | Unified third-party integrations (WhatsApp, Razorpay, Webhook HMAC-SHA256 signing) |
| `portal.integrations.controller.ts` | HTTP surface for integrations testing, tenant health status and human-only offboard |
| `portal.offboard.service.ts` | Irreversible cryptographic shredding (Rule 16 §4): ciphertext overwrite, REVOKED, audit log |
| `portal.connections.controller.ts` | HTTP handlers for connection vault; never returns a credential |
| `portal.audit.service.ts` | Append-only audit logger for portal actions with secret scrubbing |
| `portal.routes.ts` | Route table with dual-mode RBAC + Superadmin-only offboard guard |

**Tables:**
- `portal_connections` (migration `0042_portal_connections.sql`).
- `portal_projects`, `portal_runs`, `portal_audit_log` (migration `0043_portal_projects_and_runs.sql`).

## 2. API

All routes take the client organization as `?orgId=<uuid>` (query) or in the body — never
from a model or a header. Every response is `{ success, data }` or `{ data }`; errors are
`{ error: message }` or `{ success: false, error: { code, message } }`.

### Connections Vault

| Method | Path | Purpose |
| ------ | ---- | ------- |
| GET | `/connections?orgId=` | List a client's connections (max 100, newest first) |
| GET | `/connections/:provider?orgId=` | One connection's status, scopes and expiry |
| POST | `/connections` | Create/replace a connection `{ orgId, provider, secret, externalId?, scopes? }` |
| POST | `/connections/:provider/verify?orgId=` | GitHub: confirm the installation belongs to our App |
| DELETE | `/connections/:provider?orgId=` | Revoke: ciphertext overwritten, status `REVOKED` |

### GitHub App, Repositories & Actions Secrets (Rule 16)

| Method | Path | Purpose |
| ------ | ---- | ------- |
| GET | `/github/install-url?orgId=` | 1-click GitHub App install URL redirecting with client `orgId` state |
| GET | `/github/repos?orgId=` | List all GitHub repositories accessible to the client's App installation |
| GET | `/github/repos/:owner/:repo/commits?orgId=` | List recent commit history on repository default branch |
| GET | `/github/repos/:owner/:repo/secrets?orgId=` | List configured GitHub Actions repository secret names and timestamps |
| PUT | `/github/repos/:owner/:repo/secrets/:name?orgId=` | Encrypt with Libsodium sealed box (`tweetsodium`) and store secret in GitHub Actions `{ value }` |
| DELETE | `/github/repos/:owner/:repo/secrets/:name?orgId=` | Delete secret from repository GitHub Actions |

### Projects Engine

| Method | Path | Purpose |
| ------ | ---- | ------- |
| GET | `/projects?orgId=&limit=` | List client projects for tenant org |
| POST | `/projects` | One-job project creation: `{ orgId, name, targetType, repoFullName, domain, hostingRef?, dbRef? }` |
| GET | `/projects/:id?orgId=` | Get project details by ID |
| DELETE | `/projects/:id?orgId=` | Delete project and audit the deletion |

### Sovereign Project Management Suite (Zoho Projects++)

| Method | Path | Purpose |
| ------ | ---- | ------- |
| GET | `/projects/:id/tasks?orgId=&status=&milestoneId=` | List project tasks with optional Kanban status filter |
| POST | `/projects/:id/tasks` | Create work task `{ title, description?, priority?, status?, dueDate?, estimatedHours?, assigneeName? }` |
| GET | `/tasks/:taskId?orgId=` | Get detailed task entity |
| PATCH | `/tasks/:taskId/status?orgId=` | Fast status transition for Kanban drag/drop `{ status }` |
| PATCH | `/tasks/:taskId?orgId=` | Update task metadata, description, priority, or assignee |
| DELETE | `/tasks/:taskId?orgId=` | Delete task |
| GET | `/projects/:id/milestones?orgId=` | List project phases/milestones with calculated task completion stats |
| POST | `/projects/:id/milestones` | Create release phase `{ name, description?, startDate?, endDate? }` |
| PATCH | `/milestones/:milestoneId?orgId=` | Update milestone details or status |
| DELETE | `/milestones/:milestoneId?orgId=` | Delete milestone |
| GET | `/projects/:id/issues?orgId=&status=` | List bug defect reports |
| POST | `/projects/:id/issues` | Report bug defect `{ title, description?, severity?, taskId? }` |
| PATCH | `/issues/:issueId?orgId=` | Update defect status `{ status }` |
| DELETE | `/issues/:issueId?orgId=` | Delete defect |
| GET | `/projects/:id/timelogs?orgId=` | List work hours logs and summary `{ totalHours, billableHours }` |
| POST | `/projects/:id/timelogs` | Log hours on project `{ hours, isBillable?, notes?, logDate? }` |
| DELETE | `/timelogs/:timelogId?orgId=` | Delete timelog |

### Runs & Deployments Pipeline (Phase 3)

| Method | Path | Purpose |
| ------ | ---- | ------- |
| GET | `/runs?orgId=&projectId=&limit=` | List execution runs (DEPLOY, MIGRATE, BACKUP) |
| GET | `/runs/:id?orgId=` | Get run execution details, status and logs |
| POST | `/projects/:id/deploy?orgId=` | Trigger asynchronous deployment (Pages edge / VPS Caddy) |
| POST | `/projects/:id/migrate?orgId=` | Trigger tenant database schema migration run |
| POST | `/projects/:id/backup?orgId=` | Trigger encrypted tenant snapshot backup (AES-256-GCM) |

### Integrations Hub & Offboarding (Phase 4)

| Method | Path | Purpose |
| ------ | ---- | ------- |
| GET | `/integrations/status?orgId=` | Aggregated status across GitHub, Cloudflare, WhatsApp, Razorpay |
| POST | `/integrations/:provider/test` | Validate configuration payload structure for WhatsApp/Razorpay |
| POST | `/clients/:id/offboard` | Irreversible cryptographic shredding: shred secrets, revoke projects, audit (Human-Only) |


**Providers:** `github`, `cloudflare`, `whatsapp`, `razorpay`.

**GitHub specifics:** `externalId` must be the numeric `installation_id`; no personal access
token is ever accepted or stored. Access tokens are minted per call with a 1-hour TTL and are
never persisted, cached, logged or returned.

### Quote Payments & Receipts (P4)

| Method | Path | Purpose |
| ------ | ---- | ------- |
| POST | `/quotes/:quoteId/pay?orgId=` | Submit payment details/UTR for an ACCEPTED quote `{ paymentMethod, paymentReference?, notes? }` |
| GET | `/quotes/:quoteId/payments?orgId=` | List payment attempts and statuses for a specific quote |
| GET | `/payments?orgId=` | List payments and receipts for the client organization (or all orgs if Superadmin) |
| GET | `/payments/:id?orgId=` | Get payment receipt details and verification status by ID |
| POST | `/payments/:id/verify` | Director / Superadmin verifies funds receipt and issues official receipt number |
| POST | `/payments/:id/reject` | Director / Superadmin rejects invalid payment reference with reason `{ reason }` |

**Payment Methods:** `UPI`, `BANK_TRANSFER`, `RAZORPAY`, `CASH`.
**Payment Statuses:** `PENDING_VERIFICATION`, `VERIFIED`, `REJECTED`, `REFUNDED`.
**Receipt Number Scheme:** `REC-NASVEN-YYYYMM-<6-DIGIT-SEQ>-<4-CHAR-HASH>` (e.g. `REC-NASVEN-202611-000001-A1B2`). Guaranteed race-condition-free via PostgreSQL atomic sequence.

### AI Staff Policy Catalogue Registration (Rule 16 §5)

Registered in `modules/ai-staff/policy.catalog.ts`:
- `portal.list_connections` (`read`, `FULL`)
- `portal.list_projects` (`read`, `FULL`)
- `portal.list_runs` (`read`, `FULL`)
- `portal.trigger_deploy` (`write`, `APPROVE` + dry-run)
- `portal.trigger_migrate` (`write`, `APPROVE` + dry-run)
- `portal.trigger_backup` (`write`, `APPROVE` + dry-run)
- `portal.rotate_connection` (`write`, `APPROVE` + dry-run)
- Events: `portal.deploy.completed`, `portal.deploy.failed`, `portal.backup.completed`

## 2.9 Runs honesty (Rule 16 §11.2)

A run may only be `COMPLETED` with all four pieces of evidence — the commit SHA, the provider's
`deploymentId`, a reachable HTTPS URL and a log reference — checked by `assertRunCompletable()` in
`portal.runs.evidence.ts`. Without them the run is `FAILED` or `SIMULATED`.

The switch lives in `portal.runs.plane.ts`:

| Env | Behaviour |
| --- | --------- |
| `PORTAL_EXECUTION_PLANE_ENABLED` unset | Triggers record `SIMULATED` runs; consoles show the badge |
| `PORTAL_EXECUTION_PLANE_ENABLED=1` | Triggers refuse with an explicit error until a real adapter is registered — no silent faking |

API responses for a simulated trigger carry `{ simulated: true, notice: "SIMULATION ONLY …" }` with
HTTP 202. `npx tsx backend/tests/test-portal-runs-and-deployments.ts` asserts the whole contract.

## 3. Credential custody

- Master key `PORTAL_ENCRYPTION_KEY` (`openssl rand -hex 32`) lives only in the root-owned VPS
  `.env` (chmod 600). Production refuses to start without it.
- Each row stores `secret_ciphertext` (tag ‖ payload, base64), `secret_iv` (12 bytes) and
  `key_version`.
- Rotation: set `PORTAL_ENCRYPTION_KEY_PREVIOUS` to the old key, set
  `PORTAL_ENCRYPTION_KEY_VERSION` to the new generation, deploy, then reconnect or re-save each
  credential. Old rows stay readable during the window; a gap throws instead of guessing.
- A missing key generation for a stored row is a loud error, never a silent `null`.

## 4. Tests

- `npx tsx backend/tests/test-portal-connections-vault.ts` (wired into `ci.yml`):
  26 assertions — round-trip, per-row IV, tamper rejection, empty-secret
  refusal, rotation across generations, rotation-gap refusal, response shape, migration/schema laws.
- `npx tsx backend/tests/test-portal-projects-and-cloudflare.ts`: 5 assertions — project model
  shapes, domain uniqueness, tenant isolation, Cloudflare token verification, sanitization.
- `npx tsx backend/tests/test-portal-runs-and-deployments.ts`: 6 assertions — run projections,
  kind/status unions, execution state transitions, tenant isolation, and audit actions.
- `npx tsx backend/tests/test-portal-integrations-and-ai-tools.ts`: 10 assertions — AI staff policy
  catalog tools, APPROVE enforcement, human-only offboard guard, WhatsApp/Razorpay validators,
  and HMAC webhook signatures.

## 5. Environment variables

| Variable | Purpose |
| -------- | ------- |
| `PORTAL_ENCRYPTION_KEY` | AES-256-GCM master key (hex, 64 chars). Required in production. |
| `PORTAL_ENCRYPTION_KEY_PREVIOUS` | Previous generation, read-only, only during a rotation |
| `PORTAL_ENCRYPTION_KEY_VERSION` | Current generation (integer, default 1, must increase) |
| `GITHUB_APP_ID` | Our GitHub App's numeric id |
| `GITHUB_APP_PRIVATE_KEY` | App private key (PEM; `\n` escapes accepted) |

## 6. Implementation Status

All phases of `NASVEN-ARCH-PORTAL-v2.0` are **fully implemented and verified**:
1. **Phase 1:** `0042_portal_connections.sql` AES-256-GCM vault & GitHub App connector.
2. **Phase 2:** `0043_portal_projects_and_runs.sql` Projects engine & Cloudflare Pages connector.
3. **Phase 3:** Runs & deployment execution pipeline (DEPLOY, MIGRATE, BACKUP).
4. **Phase 4:** Unified integrations hub (WhatsApp, Razorpay, Webhooks), AI Staff catalog tools (`portal.*`), and Director human-only cryptographic offboarding.
5. **Phase 5:** Master Superadmin Console UI cockpit (`ClientPortalView`, `portal/` panels) at `admin.nasven.com`.
6. **Phase 6:** Dedicated Standalone Client Portal (`@nasven/portal` on Port 3107) at `portal.nasven.com`:
   - 100% separate Next.js app in `frontend/apps/portal/`.
   - Pure client self-service interface (Zero superadmin metrics, zero platform telemetry).
   - Dedicated client authentication, AES-256-GCM credentials vault dialogs (GitHub App, Cloudflare Pages, WhatsApp, Razorpay), project repository links, and execution telemetry audit log.

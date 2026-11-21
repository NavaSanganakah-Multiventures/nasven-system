# Module Guide: NASVEN Sovereign Client Portal (`portal`)

## 1. Domain Scope & Responsibility
- **Port**: 3107 (`portal.nasven.com`)
- **PM2 Process**: `nasven-app-portal`
- **Role**: Dedicated, 100% isolated self-service workspace for sovereign clients.
- **Audience**: Client organization owners and authorized client admins (Zero superadmin telemetry, zero platform metrics).
- **Core Capabilities**:
  - **Sovereign Project Management Suite (Zoho Projects++)**:
    - **Linear-Speed Kanban Board**: Drag & drop or 1-click status transitions (`TODO`, `IN_PROGRESS`, `IN_REVIEW`, `DONE`) with priority badges, assignee tags, and sub-task counts.
    - **Milestones & Sprints (Phases)**: Visual progress bar, target completion dates, and milestone-linked deliverables.
    - **Defect & Bug Tracker**: Severity rating (`CRITICAL`, `MAJOR`, `MINOR`), status tracking (`OPEN`, `INVESTIGATING`, `RESOLVED`, `CLOSED`), and reproduction notes.
    - **Timesheets & Worklogs**: Accurate sprint effort logging, billable vs internal breakdown, and total project hours summary.
    - **Deploy / Backup Triggers — `SIMULATED` (not IMPLEMENTED)**: the buttons exist and are
      recorded in `portal_runs`, but no execution plane is wired, so nothing is deployed and no
      snapshot is taken by this module. Status is written as `SIMULATED` and surfaced to the
      client as such. Real backups run from the VPS cron scripts
      (`infrastructure/backups/`), per Rule 11. Do not describe these buttons as working.
  - **Infrastructure Vault**: Client connects their GitHub App / Personal Access Token, Cloudflare Pages Scoped Token, WhatsApp Cloud API, and Razorpay Key with AES-256-GCM hardware-backed vault encryption.
  - **Deliverable Projects**: Real-time tracking of contracted client apps (Next.js web apps, mobile builds, backend APIs), production URLs, and repository deployment links.
  - **Pipeline Runs**: Request history of deployments, schema synchronizations and backups —
    recorded and labelled `SIMULATED` until the execution plane exists.
  - **Direct Client Auth**: Dedicated client login with email/password and 2FA OTP verification, purely scoped to the client's organization.

> **Client write access — pending P3.** `portalRbacMiddleware` admits any client OWNER/ADMIN, and
> only `POST /clients/:id/offboard` is Superadmin-gated. A client can therefore currently
> create, move and delete tasks, milestones, issues and timelogs. The agreed target is a
> read-only client surface plus a request flow (P3 in
> `backend/docs/portal-verification-2026-11-17.md`, gap G1).

## 2. API Integration
- Connects directly to NASVEN Core API Gateway on Port 3000 (`/api/v1/*`):
  - `POST /api/v1/auth/login` (Client authentication)
  - `POST /api/v1/auth/2fa/verify-login-otp` (Client 2FA OTP verification)
  - `GET /api/v1/auth/me` (Client profile and organization identity)
  - `GET /api/v1/portal/projects` (Client deliverables and repository links)
  - `GET /api/v1/portal/projects/:id/tasks` (List project tasks with filters)
  - `POST /api/v1/portal/projects/:id/tasks` (Create task)
  - `PATCH /api/v1/portal/tasks/:taskId/status` (Update task Kanban status)
  - `DELETE /api/v1/portal/tasks/:taskId` (Delete task)
  - `GET /api/v1/portal/projects/:id/milestones` (List project phases & progress)
  - `POST /api/v1/portal/projects/:id/milestones` (Create milestone)
  - `GET /api/v1/portal/projects/:id/issues` (List bug defects)
  - `POST /api/v1/portal/projects/:id/issues` (Report bug defect)
  - `PATCH /api/v1/portal/issues/:issueId` (Update bug status)
  - `GET /api/v1/portal/projects/:id/timelogs` (List timesheet logs & summary)
  - `POST /api/v1/portal/projects/:id/timelogs` (Log work hours)
  - `POST /api/v1/portal/projects/:id/deploy` (1-click trigger deployment)
  - `POST /api/v1/portal/projects/:id/backup` (1-click trigger snapshot backup)
  - `GET /api/v1/portal/integrations/status` (Client-scoped connection statuses)
  - `POST /api/v1/portal/connections` (Connect/update credentials with AES-256-GCM)
  - `GET /api/v1/portal/runs` (Client run history and execution telemetry)

## 3. Sovereign Guardrails
- **Zero Admin Contamination**: Strictly no superadmin controls, no platform-wide tenant tables, no SMTP configs, and no offboarding buttons visible to the client.
- **Rule 12**: No single file in this app may exceed 250 lines.
- **Rule 16**: Client secrets are encrypted with AES-256-GCM; credentials are never logged or exposed in plaintext.


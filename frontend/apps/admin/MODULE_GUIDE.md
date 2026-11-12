# Module Guide: NASVEN Master Superadmin Console (`admin`)

## 1. Domain Scope & Responsibility
- **Port**: 3100 (`admin.nasven.com`)
- **PM2 Process**: `nasven-admin-portal`
- **Role**: Executive command and telemetry cockpit for Director & Founder Acharya Pandit Dheerendra Tripathi ("Sir").
- **Key Modules**:
  - Dynamic Subscription Plans Management (CRUD, pricing, module scope, limits)
  - Multi-Tenant Organization Management, Module Mesh activation (LMS, Books, CRM, Astrology, Desk, Yagya), and 1-click Suspension/Reactivation
  - Sovereign Disaster Recovery & Encrypted Snapshots (1-click trigger, AES-256-CBC, R2 sync)
  - Heavy-Worker Async Pipeline Telemetry (Python FastAPI Port 8000 queue monitor)
  - Dual-Zone AES-256 SMTP Server Routing and live test email pings
  - Database Migrations Telemetry (0001-0029 DDL audit & apply)
  - **Sovereign Hosting Panel** — dynamic domains, Cloudflare Origin CA certificate
    upload, Caddy sync (see backend/docs/panel.md; helper = system script 0007)
  - **Client Deliverables & Integrations Portal (Rule 16)** — Third-party AES-256-GCM vault
    inspection (GitHub, Cloudflare, WhatsApp, Razorpay), Cloudflare Pages & VPS project deployments,
    runs execution telemetry (deploy/migrate/backup), and Director human-only cryptographic offboarding.
  - Sovereign VPS Port & Service Topology visualizer

## 2. API Integration
- Connects exclusively to NASVEN Core API Gateway on Port 3000 (`/api/v1/*`):
  - `/api/v1/auth/login` (Superadmin master authentication)
  - `/api/v1/auth/org-modules` (Cross-Module Mesh get/update)
  - `/api/v1/system/tenants/:id/suspend` & `/activate` (Tenant lifecycle)
  - `/api/v1/system/backups`, `/backups/status`, `/backups/trigger` (Disaster recovery)
  - `/api/v1/jobs` (Heavy worker async job telemetry)
  - `/api/v1/subscriptions/admin/plans`
  - `/api/v1/subscriptions/admin/subscriptions/assign`
  - `/api/v1/system/tenants`
  - `/api/v1/settings/smtp`
  - `/api/v1/system/migrations/status` & `/apply`
  - `/api/v1/hosting/domains` (list/add/update/delete)
  - `/api/v1/hosting/domains/:id/certificate` (Origin CA upload)
  - `/api/v1/hosting/caddyfile`, `/api/v1/hosting/apply`, `/api/v1/hosting/status`
  - `/api/v1/portal/integrations/status`, `/api/v1/portal/projects`, `/api/v1/portal/runs`
  - `/api/v1/portal/clients/:id/offboard` (Cryptographic shredding)

## 3. Sovereign AI Guardrails
- Strictly zero external managed cloud services (No Supabase, No Vercel, No AWS).
- Follow Rule 12: No single file in this app may exceed 250 lines.

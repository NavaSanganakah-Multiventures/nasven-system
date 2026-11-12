# Module Guide: NASVEN Sovereign Client Portal (`portal`)

## 1. Domain Scope & Responsibility
- **Port**: 3107 (`portal.nasven.com`)
- **PM2 Process**: `nasven-app-portal`
- **Role**: Dedicated, 100% isolated self-service workspace for sovereign clients.
- **Audience**: Client organization owners and authorized client admins (Zero superadmin telemetry, zero platform metrics).
- **Core Capabilities**:
  - **Infrastructure Vault**: Client connects their GitHub App / Personal Access Token, Cloudflare Pages Scoped Token, WhatsApp Cloud API, and Razorpay Key with AES-256-GCM hardware-backed vault encryption.
  - **Deliverable Projects**: Real-time tracking of contracted client apps (Next.js web apps, mobile builds, backend APIs), production URLs, and repository deployment links.
  - **Pipeline Runs**: Audit history of automated deployments, database schema synchronizations, and sovereign encrypted backups.
  - **Direct Client Auth**: Dedicated client login with email/password and 2FA OTP verification, purely scoped to the client's organization.

## 2. API Integration
- Connects directly to NASVEN Core API Gateway on Port 3000 (`/api/v1/*`):
  - `POST /api/v1/auth/login` (Client authentication)
  - `POST /api/v1/auth/2fa/verify-login-otp` (Client 2FA OTP verification)
  - `GET /api/v1/auth/me` (Client profile and organization identity)
  - `GET /api/v1/portal/integrations/status` (Client-scoped connection statuses)
  - `POST /api/v1/portal/connections` (Connect/update credentials with AES-256-GCM)
  - `GET /api/v1/portal/projects` (Client deliverables and repository links)
  - `GET /api/v1/portal/runs` (Client run history and execution telemetry)

## 3. Sovereign Guardrails
- **Zero Admin Contamination**: Strictly no superadmin controls, no platform-wide tenant tables, no SMTP configs, and no offboarding buttons visible to the client.
- **Rule 12**: No single file in this app may exceed 250 lines.
- **Rule 16**: Client secrets are encrypted with AES-256-GCM; credentials are never logged or exposed in plaintext.


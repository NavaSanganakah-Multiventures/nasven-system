# Nasven Ecosystem Strategic Architecture & Roadmap

**Company:** NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED  
**Brand:** NASVEN  
**Director & Founder:** Acharya Pandit Dheerendra Tripathi ("Sir")  
**Corporate Identity Number (CIN):** U62011MP2026OPC087708 | **PAN:** AAMCN2157L | **TAN:** BPLN09084F  
**Official Email:** info@navasanganakah.com  
**Registered Office:** C/O Dheerendra Tripathi, Ward No. 02, Gindorhaat, Biaora, Rajgarh- 465677, MP, India  
**Corporate Office:** Ward no. 2, Gindorhat, Suthaliya (Dist. Rajgarh), Madhya Pradesh, 465677 India  
**Document Classification:** Enterprise Strategic Roadmap & Architectural Knowledge Base

---

## 1. Executive Summary

This strategic blueprint establishes the foundational architecture for scaling the Nasven digital ecosystem across three sovereign tiers:
1. **`nasven-backend`:** Pure central headless API gateway, in-built local PostgreSQL database, and asynchronous compute engine.
2. **`nasven-frontend`:** Modular domain-driven web applications optimized for Google AI Studio with zero cross-module confusion.
3. **`nasven-infrastructure`:** Dedicated Infrastructure-as-Code (IaC) repository housing Caddy reverse proxies, sovereign LiveKit WebRTC, sub-second file & database replication, and automated disaster recovery.

---

## 2. Three-Tier Sovereign Repository Architecture

```text
NASVEN DIGITAL ECOSYSTEM
├── nasven-backend/              [Pure Central Backend Gateway & Engine]
│   ├── services/core-api/       (Node.js 20/22 + TypeScript + Hono.js on Port 3000)
│   ├── services/heavy-worker/   (Python 3.11 FastAPI Async Worker)
│   ├── shared/database/         (Central Multi-Tenant PostgreSQL Schema & Migrations 0001-0014+)
│   └── docs/                    (Authoritative API Specifications - Zero Frontend Guesswork)
│
├── nasven-frontend/             [Modular Domain-Driven UI Suite]
│   ├── shared/                  (Universal Design System: Tailwind, Shadcn, Lucide, Theme, API Client)
│   ├── lms/                     (Scholar Register, TC Engine, Batches, Attendance, Live Vedika)
│   ├── crm/                     (Contacts, Leads, Deals Pipeline)
│   ├── books/                   (GST Invoicing, Accounting Ledger, Payment Receipts)
│   ├── desk/                    (Support Tickets, SLA Tracking, Assignments)
│   └── admin/                   (Superadmin Subscription Plans, Quotas, Dual-Zone SMTP Settings)
│
└── nasven-infrastructure/       [Sovereign VPS Engine, WebRTC & High-Availability Mesh]
    ├── caddy/                   (Caddyfile, Reverse Proxy, Auto-Let's Encrypt / Cloudflare Origin CA)
    ├── livekit/                 (Standalone Sovereign WebRTC Signaling & Media Server)
    ├── coturn/                  (Sovereign STUN/TURN Media Relay Server)
    ├── replication/             (Kernel Inotify lsyncd daemon & PostgreSQL Logical Streaming pub/sub)
    ├── staging/                 (Sandboxed Port 3001 Staging Installer & 1-Click Prod-to-Staging Clone)
    ├── backups/                 (Automated PostgreSQL Dumps & Offsite Cloudflare R2 Backups)
    └── provisioning/            (One-Time VPS Hardening setup-vps.sh, UFW, Fail2ban)
```

---

## 3. Google AI Studio & AI Development Protocol

### 3.1 The 1-Click Repository Import Advantage
* By maintaining modular domain folders within `nasven-frontend`, developers can import the repository directly into Google AI Studio from any browser or device.
* Every module contains a dedicated `MODULE_GUIDE.md` anchor file specifying:
  - Applicable Backend API version (`/api/v1/lms`, `/api/v1/subscriptions`, etc.).
  - Bound data structures and TypeScript interfaces.
  - Permitted files to modify, preventing accidental alterations to adjacent modules.

### 3.2 Standard AI Prompting Protocol (Zero Confusion)
When commanding AI to build or refactor a feature, the standard prompt structure guarantees isolated, high-precision execution:
```text
"We are working inside frontend/<module>/. Read frontend/<module>/MODULE_GUIDE.md and nasven-backend/docs/<module>.md. 
Build the <FeatureName> screen using the shared UI components in frontend/shared/. 
Do NOT touch or modify any other module."
```

---

## 4. API & Auth Versioning Architecture (`v1`, `v2`, `v3`)

### 4.1 Strict Backward Compatibility Guarantee
* **Immutable `/api/v1/` Policy:** Endpoints in `/api/v1/*` are never modified in a breaking manner. Existing production clients, web apps, and future mobile applications retain 100% uptime.
* **Coexistence via Route Prefixes:** Major architectural evolutions are mounted side-by-side:
  ```typescript
  app.route('/api/v1/lms', lmsV1Router);
  app.route('/api/v2/lms', lmsV2Router); // Introduced when breaking redesign occurs
  ```

### 4.2 Future-Proof In-House Auth Evolution Roadmap
1. **Multi-Tenant Organization Switching:** Allow a single verified user to hold memberships across multiple institutions (e.g. Teacher in School A, Parent in School B) with frictionless JWT switching.
2. **Student & Parent Authentication Gateways:**
   - Student PIN Login: Admission Number / Scholar Number + Date of Birth (DOB).
   - Parent Mobile OTP: Instant login via SMS / WhatsApp OTP without password fatigue.
3. **Institutional SSO Providers:** Modular SAML / OAuth 2.0 adapters for Google Workspace for Education and Microsoft 365.
4. **Active Session & Device Management:** Track active IP addresses, device user-agents, and grant 1-click global session revocation from PostgreSQL `user_sessions`.

---

## 5. Additive Database Schema Evolution (Zero Data Loss)

1. **Unified Source of Truth:** Data is never fragmented across isolated versioned tables (e.g. no `lms_v1_students` vs `lms_v2_students`).
2. **Non-Breaking Schema Migrations:**
   - All migrations in `shared/database/migrations/` apply additive changes (`ADD COLUMN IF NOT EXISTS`, nullable fields, default values).
   - Columns are never dropped or renamed in production without formal multi-phase deprecation cycles.
3. **JSONB Dynamic Extensibility:** Operational tables utilize indexed JSONB columns (`custom_fields`, `terminology_config`) allowing custom fields and dynamic settings without altering core relational structures.

---

## 6. Action Plan & Next Milestones

1. **Milestone 1 (Infrastructure Extraction):**
   - Initialize GitHub repository `navasanganakah/nasven-infrastructure`.
   - Transfer Caddy, LiveKit, Coturn, replication, and VPS bootstrap scripts.
2. **Milestone 2 (Frontend Foundation):**
   - Initialize `nasven-frontend` structure with shared UI design system and module scaffolding (`lms`, `crm`, `books`, `desk`, `admin`).
   - Add `MODULE_GUIDE.md` context anchors in every module.
3. **Milestone 3 (Auth Modernization):**
   - Implement organization switcher and student PIN login endpoints in `services/core-api/src/modules/auth/`.
   - Update `docs/auth.md` in real-time.

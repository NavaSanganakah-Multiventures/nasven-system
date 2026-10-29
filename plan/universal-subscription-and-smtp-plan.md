# Universal Multi-Module Subscription & Dynamic Custom SMTP Architecture Plan

**Company:** NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED  
**Brand:** NASVEN | **CIN:** U62011MP2026OPC087708  
**Architecture:** Multi-Tenant Modular SaaS Platform (LMS, School ERP, CRM, Books, Desk, All-in-One)  
**Standard Compliance:** AES-256-GCM Secure Encryption, Zero-Third-Party Lock-in

---

## 1. Executive Summary & Vision
This architecture establishes a dynamic, enterprise-grade subscription and notification engine across the NASVEN monorepo. It solves two fundamental SaaS requirements:
1. **Dynamic Modular Subscriptions:** Superadmin can add, update, price, and customize plans for standalone modules (LMS, School ERP, CRM, Books, Desk) or All-in-One master suites with JSONB feature flags and quota enforcement.
2. **Dual-Zone SMTP Routing:** Platform-level system emails (Signups, 2FA, Billing Invoices) route through the master `.env` SMTP gateway, while Enterprise institutions can configure their own custom SMTP servers (encrypted in database via AES-256-GCM) for student and parent notifications.

---

## 2. Universal Subscription Model (`subscription_plans`)

### A. Plan Scope (`module_scope`)
- `LMS`: Digital courses, quizzes, gamification, and school ERP.
- `CRM`: Contacts, leads, deals, pipelines.
- `BOOKS`: Invoicing, GST tax ledgers, financial reports.
- `DESK`: Tickets, customer support, SLA management.
- `ALL_IN_ONE`: Universal master suite granting full access across all modules.

### B. Dynamic Feature Flags (`features` JSONB)
Admins can toggle any feature without code redeployments:
- `live_webrtc_classes`: WebRTC video classrooms.
- `collaborative_whiteboard`: Vector whiteboard engine.
- `school_scholar_register`: Statutory student admission register.
- `school_tc_engine`: Transfer certificate engine & public QR verification.
- `custom_smtp_server`: Ability to configure organization's own SMTP gateway.

---

## 3. Dual-Zone Email Engine (Mailer Architecture)

### Tier 1: Platform Master SMTP (`.env`)
- **Sender Identity:** `NAVASANGANAKAH MULTIVENTURES (NASVEN) <info@navasanganakah.com>`
- **Triggers:**
  - Organization owner account creation.
  - Plan subscription & GST invoice receipt.
  - Platform-wide 2FA challenges and password resets.

### Tier 2: Tenant Custom SMTP (Database Driven - AES-256-GCM)
- **Table:** `organization_smtp_settings`
- **Security:** Passwords encrypted using AES-256-GCM. Never exposed in API responses.
- **Triggers:**
  - Student admission confirmations (SR No.).
  - Daily absence & attendance SMS/Email alerts.
  - Academic report cards and exam results.
  - Transfer Certificate (TC) dispatches.
- **Graceful Fallback:** If organization has no custom SMTP or is on Free tier, fallback to System Master Mail.

---

## 4. Middleware & Gating Blueprint
- `requireSubscription(module)`: Validates that the organization holds an active subscription matching the module or `ALL_IN_ONE`.
- `requireFeature(featureKey)`: Enforces that the feature is enabled in plan or via `custom_features_override`.
- `requireQuota(quotaKey)`: Enforces numeric thresholds (e.g. maximum enrolled students).

---

## 5. Security & Zero-Env Compliance
- No single file exceeds 250 lines (Rule 12).
- Zero database envs (Rule 2).
- In-Built VPS PostgreSQL on `127.0.0.1:5432`.
- Real-time API documentation in `/docs/` (Rule 13).


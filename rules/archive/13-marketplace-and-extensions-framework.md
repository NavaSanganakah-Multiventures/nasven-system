# Rule 13 — Marketplace & Zero-Impact Extension Framework (मार्केटप्लेस एवं शून्य-प्रभाव एक्सटेंशन फ्रेमवर्क)

> **Status: ARCHIVED (Phase D4)** — Historical record only. The legacy `marketplace` app, module and `marketplace_*` tables were retired in Phases D1–D4 and dropped by migration `0060` (`plan/non-vedic-decommissioning-plan.md`). Not an active rule; current AI/agent and code-quality duties live in `rules/08-ai-governance.md` and `rules/06-code-quality.md`.

**Company:** NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | **Brand:** NASVEN  
**Scope:** Universal Marketplace Portal (`marketplace.nasven.com`), CRM Communications, Third-Party Telephony & Messaging Ecosystem.

---

## 1. Zero Core Pollution Law (मूल कोड में शून्य हस्तक्षेप नियम)

1. **No Vendor Spaghetti in Core:** 
   - Core CRM, LMS, Books, Desk, or Admin controllers MUST NEVER directly import vendor-specific SDKs, proprietary endpoints, or vendor-specific data shapes (e.g., Meta WhatsApp Cloud API, Plivo, Arattai).
   - Core entities (e.g. `crm_contacts`, `crm_deals`, `lms_courses`, `books_invoices`) remain 100% sovereign, clean, and independent of external APIs.
2. **Abstract Event & Adapter Protocol:**
   - Any core module invoking communications MUST call the unified `MarketplaceProviderEngine` or emit internal domain events (e.g., `COMMUNICATION_DISPATCH`, `CLICK_TO_CALL`, `INVOICE_SENT`).
   - If an organization has not enabled or configured an extension, the system MUST fail gracefully with informative error codes (`EXTENSION_NOT_INSTALLED`, `PROVIDER_UNAVAILABLE`), never throwing uncaught exceptions or crashing operations.

---

## 2. Write Once, Serve Everywhere (एक बार विकास, सर्वत्र उपयोग)

1. **Universal Adapter Contracts:**
   - All third-party communication extensions MUST implement standardized interface contracts:
     - `IMessagingProvider`: Text messages, templates, media, interactive buttons, webhook verification.
     - `IVoiceCallProvider`: Click-to-call, call status polling, call recordings, IVR transfer, call webhook handlers.
2. **Cross-Module Reusability:**
   - A single installed messaging extension (e.g., WhatsApp Cloud API or Arattai) is instantly usable across:
     - **CRM:** Lead nurturing, deal follow-ups, customer outreach.
     - **LMS:** Class commencement reminders, quiz results, homework alerts.
     - **Books:** GST Invoice PDF dispatch, payment receipt alerts, overdue payment reminders.
     - **Desk:** Ticket creation acknowledgments, SLA escalation alerts.
     - **Yagya Ashram:** Vedic sankalp booking confirmations, muhurta alerts.

---

## 3. Multi-Tenant Isolation & Zero-Plaintext Credential Law

1. **Strict Organization Scoping:**
   - Every extension installation record in `organization_extensions` MUST contain `org_id UUID` with composite index `(org_id, extension_id)`.
   - Organizations never share credentials, phone numbers, or account SIDs.
2. **Mandatory AES-256-GCM Encryption:**
   - Sensitive credentials (e.g., WhatsApp Permanent Tokens, Plivo Auth Tokens, Phone IDs) MUST NEVER be stored in plaintext.
   - They MUST be encrypted via `CryptoEngine.encryptAes256Gcm` before database insertion and decrypted strictly in memory at runtime when executing an outbound API request.

---

## 4. Inbound Webhook Verification & Non-Blocking Async Ingestion

1. **Cryptographic Webhook Signature Verification:**
   - Inbound webhook endpoints (`/api/v1/marketplace/webhooks/:slug`) MUST cryptographically verify signatures (e.g., Meta `X-Hub-Signature-256`, Plivo Signature) before processing.
   - Forged or unsigned webhook payloads MUST be immediately rejected with `HTTP 403 Forbidden` and recorded in `security_audit_logs`.
2. **Sub-10ms Ingestion:**
   - External webhooks MUST immediately return `HTTP 200 OK` to prevent external retry storms. Heavy processing (CRM lead creation, conversation transcript sync) is dispatched to background jobs.

---

## 5. Sovereign Marketplace Web Portal (`marketplace.nasven.com` - Port 3106)

1. **Dedicated Monorepo Application:**
   - Resides in `frontend/apps/marketplace/` (`@nasven/marketplace`).
   - Reverse-proxied via Caddy on `marketplace.nasven.com` and managed under PM2 (`nasven-app-marketplace`).
2. **Capabilities:**
   - Browse marketplace extensions categorized by Communication, Voice/Telephony, Payments, and Analytics.
   - 1-Click Install / Uninstall per active organization.
   - Setup Wizard with step-by-step API credential configuration, webhook URL copying, and connection testing.
   - Live activity logs and delivery telemetry.


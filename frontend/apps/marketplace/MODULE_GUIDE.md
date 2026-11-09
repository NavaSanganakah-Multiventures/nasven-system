# Nasven Marketplace & Extensions Portal - AI Module Guide

**Company:** NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED  
**Brand:** NASVEN  
**Scope:** `frontend/apps/marketplace`  
**Package:** `@nasven/marketplace`  
**Port:** `3106` (`marketplace.nasven.com`)  
**Backend API Specification:** `backend/docs/marketplace.md` (`/api/v1/marketplace/*`)  
**Constitutional Rule:** Rule 13 — Zero-Impact Extensible Architecture

---

## 1. Module Overview & UI Capabilities
- **Sovereign Extension Catalog:** Browse installable third-party integrations (WhatsApp Cloud API, Plivo Voice & SMS Telephony, Arattai Business Messaging, Razorpay Payments, etc.) with real-time category filtering (`MESSAGING`, `TELEPHONY`, `PAYMENTS`, `UTILITY`).
- **1-Click Secure Installation Modal:** Dynamic field rendering based on extension requirement schema (`required_fields`), encrypting credentials using in-house AES-256-GCM before saving to PostgreSQL.
- **Installed Extensions Manager:**
  - Active/Inactive toggle switches.
  - Webhook URL display (`https://api.nasven.com/api/v1/marketplace/webhooks/:slug`) with 1-click clipboard copy.
  - Webhook Secret key management for HMAC-SHA256 signature verification.
  - Safe uninstallation with cascading cleanup.
- **Live Activity & Audit Trail:** Real-time log table showing outbound calls, WhatsApp messages, inbound webhook events, statuses (`SENT`, `DELIVERED`, `INITIATED`), durations, and payload inspection.
- **Cross-App Communication Quick Actions:** Seamless backend bridge empowering CRM, LMS, Books, and Desk with 1-Click Call and Send-WhatsApp without adding external dependencies to those apps.

---

## 2. In-Repo AI Guardrails (Strict Isolation)
1. **Directory Boundary:** When working on Marketplace, the AI must STRICTLY operate inside `frontend/apps/marketplace/`. Never pollute adjacent app folders or core backend business logic.
2. **API Alignment:** Always align request/response payloads with `backend/docs/marketplace.md`.
3. **Authentication:** Bearer JWT Access Token from `localStorage.getItem('nasven_access_token')` with `x-org-id` context.


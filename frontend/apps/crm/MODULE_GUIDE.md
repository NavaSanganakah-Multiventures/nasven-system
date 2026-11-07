# Nasven CRM Frontend - AI Module Guide

**Company:** NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED  
**Brand:** NASVEN  
**Scope:** `frontend/apps/crm`  
**Package:** `@nasven/crm`  
**Backend API Specification:** `backend/docs/crm.md` (`/api/v1/crm/*`) & `backend/docs/desk.md` (`/api/v1/desk/*`)  

---

## 1. Module Overview & UI Features
- **Sovereign 360° Unified Data Mesh Drawer (Rule 09):** Dual-tab slideout drawer (`components/drawers/contact-detail-drawer.tsx`):
  - *Tab 1 (Profile & AI):* Contact credentials, 3D AI Cognitive Core lead scoring, next-step recommendations, and 1-click Call/WhatsApp/Email action strip.
  - *Tab 2 (360° Data Mesh):* Sub-millisecond aggregation across Books (Total Billed, Total Paid, Outstanding Balance in ₹, recent invoice list), LMS (enrolled cohorts, grade levels, active enrollment status), Desk (open support tickets, SLA priority), and CRM (associated deals & valuation).
- **Sales Deals Kanban Pipeline (₹ Valuation):** Interactive drag-and-drop Kanban board (`components/views/pipeline-view.tsx`) tracking deals across 5 enterprise stages (`QUALIFICATION`, `PROPOSAL`, `NEGOTIATION`, `CLOSED_WON`, `CLOSED_LOST`) with aggregated column valuations in INR (₹) and quick stage advancement.
- **Deal Creation & Milestone Editing:**
  - Create Deal Modal (`components/modals/create-deal-modal.tsx`) to log new sales deals.
  - Edit Deal Modal (`components/modals/edit-deal-modal.tsx`) for milestone updates, probability weighting, and **1-Click Conversion to Books GST Invoice (Rule 09)** upon deal closing.
- **Bulk Contact CSV Import Suite:** Modal dialog (`components/modals/import-contacts-modal.tsx`) with file upload and text area CSV parser, sample template generator, and atomic bulk database insertion (`POST /api/v1/crm/contacts/bulk`).
- **Desk Support & SLA Escalation Suite:** Dedicated Helpdesk panel (`components/views/desk-view.tsx`) with real-time SLA countdown tracking (Urgent: 2h, High: 8h, Medium: 24h, Low: 48h), breach alerts, 1-click SLA escalation, and threaded communication notes.
- **Contacts & Leads Directory:** Real-time search, filters, tags, lead status, custom fields, and CSV export/import shortcuts.
- **Deals & Pipeline Funnel (3D):** Interactive Three.js / Canvas 3D funnel visualization (`components/3d/pipeline-funnel-3d.tsx`).
- **AI Cognitive Core (3D):** Predictive lead scoring, deal velocity, and cognitive insights (`components/3d/ai-cognitive-core-3d.tsx`).
- **Analytics & Reports:** Stage velocity, conversion rates, monthly revenue pipeline.
- **Dual-Mode Client:** Live backend sync via `lib/api-client.ts` with local fallback simulation for offline/sandboxed development.

---

## 2. In-Repo AI Guardrails (Strict Isolation)
1. **Directory Boundary:** When working on CRM, the AI must STRICTLY operate inside `frontend/apps/crm/`. Never modify files in adjacent applications (`lms/`, `books/`, `astrology/`, etc.) or `backend/`.
2. **API Alignment:** Always align frontend request/response payloads with `backend/docs/crm.md` and `backend/docs/desk.md`.
3. **Authentication:** Bearer JWT Access Token from `localStorage.getItem('nasven_access_token')` with `org_id` context.

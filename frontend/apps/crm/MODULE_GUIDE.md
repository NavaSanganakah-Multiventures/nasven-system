# Nasven CRM Frontend - AI Module Guide

**Company:** NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED  
**Brand:** NASVEN  
**Scope:** `frontend/apps/crm`  
**Package:** `@nasven/crm`  
**Backend API Specification:** `backend/docs/crm.md` (`/api/v1/crm/*`) & `backend/docs/desk.md` (`/api/v1/desk/*`)  

---

## 1. Module Overview & UI Features
- **Sales Deals Kanban Pipeline (₹ Valuation):** Interactive drag-and-drop Kanban board (`components/views/pipeline-view.tsx`) tracking deals across 5 enterprise stages (`QUALIFICATION`, `PROPOSAL`, `NEGOTIATION`, `CLOSED_WON`, `CLOSED_LOST`) with aggregated column valuations in INR (₹) and quick stage advancement.
- **Deal Creation & Milestone Tracking:** Modal dialog (`components/modals/create-deal-modal.tsx`) to log new sales deals with associated contacts, amounts, probability weights, and expected closing dates.
- **Desk Support & SLA Escalation Suite:** Dedicated Helpdesk panel (`components/views/desk-view.tsx`) with real-time SLA countdown tracking (Urgent: 2h, High: 8h, Medium: 24h, Low: 48h), breach alerts, 1-click SLA escalation, and threaded communication notes.
- **Contacts & Leads Directory:** Real-time search, filters, tags, lead status, custom fields.
- **Deals & Pipeline Funnel (3D):** Interactive Three.js / Canvas 3D funnel visualization (`components/3d/pipeline-funnel-3d.tsx`).
- **AI Cognitive Core (3D):** Predictive lead scoring, deal velocity, and cognitive insights (`components/3d/ai-cognitive-core-3d.tsx`).
- **Analytics & Reports:** Stage velocity, conversion rates, monthly revenue pipeline.
- **Dual-Mode Client:** Live backend sync via `lib/api-client.ts` with local fallback simulation for offline/sandboxed development.

---

## 2. In-Repo AI Guardrails (Strict Isolation)
1. **Directory Boundary:** When working on CRM, the AI must STRICTLY operate inside `frontend/apps/crm/`. Never modify files in adjacent applications (`lms/`, `books/`, `astrology/`, etc.) or `backend/`.
2. **API Alignment:** Always align frontend request/response payloads with `backend/docs/crm.md` and `backend/docs/desk.md`.
3. **Authentication:** Bearer JWT Access Token from `localStorage.getItem('nasven_access_token')` with `org_id` context.

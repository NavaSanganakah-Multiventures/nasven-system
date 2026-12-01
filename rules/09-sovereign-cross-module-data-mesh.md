# Rule 09 — Sovereign Vedic Core & Platform Data Mesh (स्वदेशी वैदिक डेटा एकीकरण संविधान)

**Company:** NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | **Brand:** NASVEN  
**Director:** Acharya Pandit Dheerendra Tripathi ("Sir")  
**Status:** **TRANSITIONING** — Decoupling active Vedic/Core modules from legacy `crm`/`books`/`lms`/`desk` tables prior to phased removal (`Rule 20 §4.2`).

---

## 1. Unified Sovereign PostgreSQL Fabric

1. **No External Sync Webhooks or Fragmented Databases:**
   NASVEN rejects multi-database silos, polling crons, and duplicate customer tables. All retained modules operate on a single unified PostgreSQL database routed via the `Rule 18` `db` adapter (`Neon PostgreSQL` via Cloudflare Hyperdrive on `RUNTIME=workers` primary, or local PostgreSQL `127.0.0.1:5432` on dedicated VPS fallback).
2. **Retained Vedic & Platform Core Scope:**
   - **Vedic / IKS Domain Modules:** `astrology`, `vedic-os`, `yagya`, `mobile` (`astrology_offline` sync).
   - **Shared Platform Core:** `auth`, `storage`, `payments`, `subscriptions`, `hosting`, `public`, `settings`, `system`, `jobs`, `integrations`, `ai`.
3. **Sub-Millisecond Relational Integrity:**
   Cross-module links (e.g., an Astrology consultation linked to a Razorpay payment or generated PDF `media_files` asset) execute inside tight atomic transactions (`BEGIN...COMMIT`) using indexed `org_id` joins (`Rule 10 §1.1`).

---

## 2. Mandatory Decoupling from Retiring Non-Vedic Tables (`Phase D1`)

Legacy cross-module links to non-Vedic tables (`crm_contacts`, `crm_deals`, `books_invoices`, `lms_*`, `desk_tickets`, `portal_*`, `agent_*`) are **DEPRECATED** and MUST be removed in Phase **D1** before dropping backend modules (**D3**) or database tables (**D4**, `Rule 04 §7`):

1. **Auth (`auth.service.ts`, `institutional-policy.service.ts`):** Stop creating `lms_student_profiles` / `lms_gamification_profiles` rows on user registration and remove `lms_scholar_register` policy queries.
2. **Astrology (`consultations.*`):** Consultations (`astrology_appointments`) become self-contained (`client_name`, `phone`, `email`, optional `user_id`) and stop inserting/reading `crm_contacts` or `crm_contact_id`.
3. **Subscriptions & Payments (`subscription.controller.ts`, `quota.service.ts`):** Track subscription billing strictly through `razorpay_orders` / `razorpay_payments` / `organization_subscriptions` without inserting into `books_invoices` or counting `lms_courses` / `lms_scholar_register`.
4. **Offline Mobile Sync (`mobile-sync.*`, `astrology_offline`):** Retire `crm_offline`, `books_offline`, `crm_contacts`, `crm_deals`, and `books_invoices` sync targets; standardize purely on Vedic client/chart/consultation records.
5. **Vedic OS (`vastu.service.ts`):** Remove legacy queries against `books_invoices` and `desk_tickets`.
6. **Core Dispatch & Mock Store (`event.dispatcher.ts`, `contact-resolver.ts`, `mock-store.ts`):** Sever `ai-staff`, `crm_contacts`, and `lms_*` dependencies during D1–D3.

---

## 3. Organization Isolation & Authority (`org_id`, `role = 'OWNER'`)

1. **Tenant Isolation Everywhere:** Every active domain and billing table retains `org_id UUID` + `INDEX (org_id, created_at DESC)`.
2. **Scoped Authority:** An `OWNER` inside an organization exercises sovereign control over enabled Vedic/IKS modules (`enabled_modules`: e.g. `["astrology", "vedic-os", "yagya"]`) while external academy/business roles stay isolated per `organization_members` (`Rule 02 §8.1`).
3. **Zero Data Duplication:** Vedic client records, consultation appointments, saved kundlis, digital scriptural assets, and payment receipts reference single normalized PostgreSQL records rather than copying profiles across tables.

## 4. Internal Event Bus Law (outbox, Rule 09.9)

1. Domain events travel through `event_outbox` (transactional outbox), never through
   direct cross-module calls. Producers write one row and continue — the HTTP response
   never waits for a consumer.
2. Event names come from `EVENT_CATALOG` (`attendance.marked`, `payment.received`,
   `scholar.created`, `invoice.overdue`, `ticket.created`, `policy.run`). A new event
   means updating the catalogue **and** the producer in the same PR.
3. Consumers are idempotent: the same event may be delivered more than once (retry,
   restart), so handlers must be safe to re-run.
4. Retry policy lives in the bus: `FOR UPDATE SKIP LOCKED` claim, squared backoff,
   `DEAD` after `max_attempts`. Silent loss is forbidden — a failure is retried or
   parked visibly.
5. Modules still never write into another module's tables; the event carries an id and
   the consumer reads through its own service layer.


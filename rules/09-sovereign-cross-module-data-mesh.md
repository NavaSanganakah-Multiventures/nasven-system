# Rule 09 — Sovereign Cross-Module Data Mesh (स्वदेशी बहु-मॉड्यूल एकीकरण संविधान)

**Company:** NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | **Brand:** NASVEN  
**Director:** Acharya Pandit Dheerendra Tripathi ("Sir")

---

## 1. Zero-Copy In-Database Architecture (Zoho-Antithesis Law)

1. **No External Sync Webhooks or Queue Polling:**
   Proprietary SaaS architectures (like Zoho Books, Zoho CRM, Zoho Desk) rely on fragile external webhooks, scheduled background sync cron jobs (5-15 minute delays), token-based sync connectors, and duplicate records. This creates severe database bloat, sync lag, and data inconsistency.
2. **Unified Sovereign PostgreSQL Fabric:**
   In NASVEN, all applications (LMS, Books, CRM, Astrology, Desk, Yagya Ashram) reside within the same sovereign monorepo and operate on a single unified PostgreSQL database selected via the `Rule 18` `db` adapter (`Neon PostgreSQL` via Cloudflare Hyperdrive on `RUNTIME=workers` primary, or local PostgreSQL on `127.0.0.1:5432` on `RUNTIME=node-vps` dedicated Linux VPS fallback).
3. **Sub-Millisecond Relational Links:**
   Cross-module data linking (e.g. an LMS student enrollment generating a Books invoice or a CRM lead) executes inside atomic database transactions (`BEGIN...COMMIT`) or queries directly via indexed relational joins (`INDEX (org_id, created_at DESC)`).
   Database load is mathematically minimal (< 1ms execution, 0% background sync overhead).

---

## 2. Universal Organization Multi-Module Enablement (`enabled_modules`)

1. **No Application Silos:**
   An organization is never restricted to a single domain. Any organization can activate any combination or all modules simultaneously:
   `enabled_modules: ["lms", "books", "crm", "astrology", "desk", "yagya"]`.
2. **Default Module Configurations by Organization Type:**
   - `GURUKUL` / `SCHOOL` / `COLLEGE`: Default `["lms", "books", "desk"]`.
   - `BUSINESS`: Default `["books", "crm", "desk"]`.
   - `ENTERPRISE`: Default `["lms", "books", "crm", "astrology", "desk", "yagya"]`.
3. **Autonomous Dynamic Enablement:**
   The organization `OWNER` can dynamically toggle modules ON or OFF through the organization settings without database schema alterations.

---

## 3. Sovereign Multi-Module Ownership (`role = 'OWNER'`)

1. **Universal Sovereign Authority:**
   When a user has `role = 'OWNER'` in an organization, that ownership authority automatically applies across **all enabled modules** for that `org_id`:
   - In **LMS**: Full authority over curricula, courses, batches, faculty, and student admissions.
   - In **Books**: Full authority over GST invoices, cash receipts, bank ledgers, financial reports.
   - In **CRM**: Full authority over sales pipelines, leads, conversion funnels, deals.
   - In **Astrology**: Full authority over Vedic ephemeris consultations and client reports.
   - In **Desk**: Full authority over customer support, SLAs, and internal resolution notes.
2. **Strict Multi-Org Context Isolation:**
   - A user can create and own multiple organizations (unlimited businesses and institutions).
   - In Org A (their Gurukul), they are `OWNER` (full control over LMS, Books, CRM).
   - In Org B (an external academy where they are learning), they are `STUDENT` (LMS read-only student access, Books and admin strictly blocked with HTTP 403).
   - Context is switched cleanly via `POST /api/v1/auth/switch-org` and the universal `OrgSwitcher`.

---

## 4. Universal 360° Profile & Cross-Module Linking

1. **Single Source of Truth for Contacts / Customers / Students:**
   - When a student enrolls in LMS, their record links to `crm_contacts` with tag `STUDENT` under the same `org_id`.
   - When an admission or course fee is recorded, a corresponding `books_invoices` record is created with `source_module = 'LMS'` and `source_ref_id = <batch_or_course_id>`.
   - In CRM, opening a contact profile provides a unified 360° view:
     - **LMS Tab**: Enrolled courses and attendance.
     - **Books Tab**: Invoices, total billing, outstanding balance.
     - **Desk Tab**: Open and resolved support tickets.
     - **Astrology Tab**: Completed horoscope or kundali consultation records.
2. **Zero Redundancy (Zero-Copy):**
   No data is copied between tables; each module reads the relational foreign keys directly in sub-millisecond real-time queries.

## 5. Internal Event Bus Law (outbox, Rule 09.9)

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


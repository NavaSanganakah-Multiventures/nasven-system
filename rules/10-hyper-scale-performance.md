# Rule 10 — Hyper-Scale Performance & Billion-Record Laws (अति-उच्च प्रदर्शन संविधान)

**Company:** NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | **Brand:** NASVEN  
**Director:** Acharya Pandit Dheerendra Tripathi ("Sir")

---

## 1. Billion-Scale Query Law (अरबों रिकॉर्ड्स का नियम)

1. **Mandatory Multi-Tenant B-Tree Indexes:**
   Every operational table containing transactional or domain data MUST include an `org_id UUID` column with a composite B-Tree index:
   ```sql
   INDEX (org_id, created_at DESC)
   ```
   In a table containing 1,000,000,000 (एक अरब) rows, a composite B-Tree bounds lookup depth in RAM to 3-4 hops (~0.1-0.2ms lookup), ensuring instant query response times regardless of data volume.
2. **Zero Full-Table Scans (पूर्ण टेबल स्कैन का पूर्ण निषेध):**
   Any query executed without an indexed `org_id` filter or with an unconstrained `SELECT * FROM table` across tenants is strictly prohibited.
3. **Mandatory Pagination:**
   Every listing endpoint MUST enforce bounded pagination (`LIMIT` maximum 100, `OFFSET` or keyset pagination). Unbounded queries returning open-ended rows are blocked at the controller level.

---

## 2. Declarative Table Partitioning Law (घोषणात्मक विभाजन)

1. **High-Volume Transactional Tables:**
   Tables scaling beyond tens of millions of records (such as `books_invoices`, `lms_daily_attendance`, `desk_ticket_messages`, `system_jobs`) must be partitioned:
   - **Hash Partitioning:** `PARTITION BY HASH (org_id)` across 64 or 128 sub-tables for even tenant distribution.
   - **Range Partitioning:** `PARTITION BY RANGE (created_at)` by year/quarter for historical append-heavy audit streams.
2. **Partition Pruning:**
   Every query filter MUST supply the partition key (`org_id` or `created_at`) so PostgreSQL instantly prunes 99% of partitions, restricting disk I/O to a single small sub-table.
3. **Implementation Status (as of migration 0034):**
   **No table is partitioned yet.** This section is a design law, not a description of the current schema — no migration contains `PARTITION BY`. Until the conversion lands (table rewrite + rename + monthly partition auto-create in a maintenance window), every document and PR must describe partitioning as **PLANNED**, never as shipped.

---

## 3. Asynchronous Heavy Compute Pipeline (Node.js Non-Blocking Law)

1. **Node.js Never Blocks Event Loop:**
   Node.js (`nasven-core-api`) handles fast, non-blocking I/O (REST APIs, Auth, WebSockets). It must NEVER execute CPU-heavy tasks on the primary thread.
2. **Heavy Tasks Dispatched to Python Worker:**
   Tasks requiring heavy CPU compute (PDF generation, OCR text extraction, bulk Excel/CSV processing, AI model calls, complex planetary ephemeris loops) MUST be dispatched to the standalone Python FastAPI Heavy Worker (`nasven-heavy-worker` on port 8000) returning `HTTP 202 Accepted`.
3. **State Tracking in `system_jobs`:**
   Every async job is registered in `system_jobs` (`status = 'PENDING'`) and updated upon worker callback (`'COMPLETED'` or `'FAILED'`).

---

## 4. Connection Pool & Transaction Discipline

1. **Connection Pooling (pg-pool / PgBouncer):**
   All database clients must be checked out and released immediately in `finally` blocks. Idle open transactions (`IDLE in transaction`) longer than 5 seconds are terminated automatically by server timeouts.
2. **Atomic Micro-Transactions:**
   Cross-table updates must execute inside tight `BEGIN...COMMIT` blocks. Long-running locks on operational tables are forbidden.
3. **Latency Ceilings:**
   - Standard CRUD: < 20ms
   - Complex Relational Joins & 360° Profile Queries: < 100ms
   - Any API endpoint taking > 200ms must be optimized immediately.

---

## 5. Zero-Copy In-Database Federation

1. **Direct Relational Joins over API Waterfalls:**
   Cross-module data linking (LMS courses, Books invoices, CRM contacts, Desk tickets) must utilize indexed relational foreign keys within PostgreSQL rather than chained microservice HTTP waterfalls.
2. **Zero Data Duplication:**
   A contact, student, or client identity must never be copied across separate tables; domain modules reference the single source of truth via relational views.


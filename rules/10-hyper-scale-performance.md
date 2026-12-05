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
   Tables scaling beyond tens of millions of records (such as `astrology_appointments`, `mobile_sync_records`, `security_audit_logs`, `system_jobs`) must be partitioned:
   - **Hash Partitioning:** `PARTITION BY HASH (org_id)` across 64 or 128 sub-tables for even tenant distribution.
   - **Range Partitioning:** `PARTITION BY RANGE (created_at)` by year/quarter for historical append-heavy audit streams.
2. **Partition Pruning:**
   Every query filter MUST supply the partition key (`org_id` or `created_at`) so PostgreSQL instantly prunes 99% of partitions, restricting disk I/O to a single small sub-table.
3. **Implementation Status (as of migration 0034):**
   **No table is partitioned yet.** This section is a design law, not a description of the current schema — no migration contains `PARTITION BY`. Until the conversion lands (table rewrite + rename + monthly partition auto-create in a maintenance window), every document and PR must describe partitioning as **PLANNED**, never as shipped.

---

## 3. Asynchronous Heavy Compute Pipeline (Non-Blocking Law)

1. **API Runtime Never Blocks Event Loop:**
   `nasven-core-api` (the VPS Docker `api` container; the Workers path is retired) handles fast, non-blocking I/O. Request paths must not run long blocking loops or spawn unbounded child processes.
2. **Portable Compute vs Heavy Worker Offload:**
   - Primary Vedic astronomical math (`astronomy-engine`), Panchang/Muhurta, Paninian parsing, and Devanagari HTML+SVG report generation stay fast and pure TypeScript inside `core-api` so Cloudflare Workers executes them without depending on port 8000.
   - True batch CPU tasks (bulk OCR, giant CSV/Excel ingestion, heavy VPS `WeasyPrint` batch PDF pipelines) dispatch asynchronously (`HTTP 202 Accepted`) over HTTP when a worker runtime (`PYTHON_WORKER_URL` / VPS) is configured (`Rule 18 §4.1`).
3. **State Tracking in `system_jobs`:**
   Every async job is registered in `system_jobs` (`status = 'PENDING'`) and updated upon worker/adapter completion (`'COMPLETED'` or `'FAILED'`).

---

## 4. Connection Pool & Transaction Discipline

1. **Connection Pooling (pg-pool / Neon pooling):**
   The VPS Docker `api` container uses `pg-pool` against Neon; Neon's own pooler may be used in front of it. Hyperdrive applies only to the retired Workers path (`Rule 18`). Check out clients safely and never hold idle open transactions (`IDLE in transaction`) past 5 seconds.
2. **Atomic Micro-Transactions:**
   Cross-table updates must execute inside tight `BEGIN...COMMIT` blocks. Long-running locks on operational tables are forbidden.
3. **Latency Ceilings:**
   - Standard CRUD: < 20ms
   - Complex Relational Joins & 360° Profile Queries: < 100ms
   - Any API endpoint taking > 200ms must be optimized immediately.

---

## 5. Zero-Copy In-Database Federation

1. **Direct Relational Joins over API Waterfalls:**
   Cross-module data linking (Astrology consultations, Razorpay orders/payments, Vedic OS profiles, `media_files`) must utilize indexed relational foreign keys within PostgreSQL rather than chained microservice HTTP waterfalls.
2. **Zero Data Duplication:**
   A contact, student, or client identity must never be copied across separate tables; domain modules reference the single source of truth via relational views.


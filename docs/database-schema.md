# Nasven Central PostgreSQL Database Schema & Architecture

**Company:** NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED  
**Brand:** NASVEN | **CIN:** U62011MP2026OPC087708  
**Architecture:** Single Unified Multi-Tenant PostgreSQL Instance (Connection Pooled via `pg-pool`)

---

## 1. Multi-Tenancy Principles
* Every transactional and operational table enforces an `org_id UUID NOT NULL` column referencing `organizations(id)`.
* Composite B-Tree indexes on `(org_id, created_at DESC)` and `(org_id, status)` ensure linear scale for millions of organizations.
* Dependent records (sessions, OTPs, contacts, course lessons, tickets) strictly enforce `ON DELETE CASCADE`.
* Financial ledger records (`books_invoices`) enforce `ON DELETE RESTRICT` with soft-deletion (`is_deleted = TRUE, deleted_at = NOW()`).

---

## 2. Table Schemas

### `organizations`
| Column | Type | Constraints | Description |
|---|---|---|---|
| `id` | `UUID` | PRIMARY KEY DEFAULT `gen_random_uuid()` | Unique Organization Identifier |
| `name` | `VARCHAR(255)` | NOT NULL | Registered Business / Gurukul Name |
| `slug` | `VARCHAR(120)` | NOT NULL UNIQUE | URL subdomain or routing slug |
| `org_type` | `VARCHAR(50)` | NOT NULL DEFAULT `'BUSINESS'` | `'GURUKUL'`, `'SCHOOL'`, `'COLLEGE'`, `'ENTERPRISE'` |
| `terminology_config` | `JSONB` | NOT NULL DEFAULT `'{}'` | Custom vocabulary mapping |
| `module_settings` | `JSONB` | NOT NULL DEFAULT `'{}'` | Feature toggles per tenant |
| `is_active` | `BOOLEAN` | NOT NULL DEFAULT `TRUE` | Tenant operational status |
| `created_at` | `TIMESTAMPTZ` | NOT NULL DEFAULT `CURRENT_TIMESTAMP` | Creation timestamp |

### `users`
| Column | Type | Constraints | Description |
|---|---|---|---|
| `id` | `UUID` | PRIMARY KEY DEFAULT `gen_random_uuid()` | User Identifier |
| `email` | `VARCHAR(255)` | NOT NULL UNIQUE | Verified User Email |
| `phone` | `VARCHAR(30)` | UNIQUE | User Mobile Number |
| `password_hash` | `VARCHAR(255)` | NOT NULL | Bcrypt (12 rounds) or Argon2id |
| `full_name` | `VARCHAR(150)` | NOT NULL | Full Name |
| `is_superadmin` | `BOOLEAN` | NOT NULL DEFAULT `FALSE` | Global administrative flag |

### `organization_members`
| Column | Type | Constraints | Description |
|---|---|---|---|
| `id` | `UUID` | PRIMARY KEY | Membership Identifier |
| `org_id` | `UUID` | FK `organizations(id)` ON DELETE CASCADE | Target Organization |
| `user_id` | `UUID` | FK `users(id)` ON DELETE CASCADE | Associated User |
| `role` | `VARCHAR(50)` | NOT NULL DEFAULT `'MEMBER'` | `'OWNER'`, `'ADMIN'`, `'MANAGER'`, `'STAFF'`, `'STUDENT'` |
| `permissions` | `JSONB` | NOT NULL DEFAULT `'[]'` | Granular permission scopes |

---

## 3. Maintenance Routine (`cleanup-cron.sql`)
A daily automated routine purges expired OTPs (`expires_at < NOW()`), stale sessions, and completed `system_jobs` older than 30 days to optimize database quotas.

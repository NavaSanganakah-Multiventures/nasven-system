# Enterprise Database Migrations & DDL API Guide

**Company:** NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED  
**Brand:** NASVEN | **CIN:** U62011MP2026OPC087708  
**Architecture:** Programmatic Migration Engine | Atomic Transactions (`BEGIN ... COMMIT`) | Zero-Lock-In

---

## 1. Enterprise Principles
1. **No Manual Dashboard Dependency:** Never rely on manual SQL execution in Supabase or VPS terminals for production schema changes.
2. **Atomic Rollback Guarantee:** Every migration file runs inside an isolated PostgreSQL transaction. If an error occurs, it rolls back automatically without corrupting existing data.
3. **Execution History:** PostgreSQL maintains an internal tracking table `_schema_migrations` storing executed versions, checksums, and latency in milliseconds.
4. **100% VPS Portability:** Uses standard PostgreSQL connection pooling (`pg-pool`). Works identically on Supabase PostgreSQL and Linux VPS PostgreSQL.

---

## 2. Migration Directory Structure
All versioned SQL files reside in: `/backend/shared/database/migrations/`
```text
/backend/shared/database/migrations/
├── 0001_initial_core_schema.sql         # Master tables (Users, Orgs, CRM, LMS, Books, Desk)
├── 0002_add_composite_indexes.sql       # Performance B-Tree indexes (org_id, created_at)
├── 0003_add_maintenance_routines.sql    # Automated cleanup and purge functions
└── 0004_...sql                          # Your future schema additions / modifications
```

---

## 3. How to Add a New Migration in the Future
When you need to add a new table, column, or index:
1. Create a new numbered file in `/backend/shared/database/migrations/`, e.g., `0004_add_custom_crm_fields.sql`:
   ```sql
   ALTER TABLE crm_contacts ADD COLUMN IF NOT EXISTS lead_score INTEGER DEFAULT 0;
   CREATE INDEX IF NOT EXISTS idx_crm_lead_score ON crm_contacts (org_id, lead_score DESC);
   ```
2. Trigger the migration via API: `POST /api/v1/system/migrations/apply`.
3. The engine detects that `0001`, `0002`, `0003` are already applied, executes only `0004`, and updates `_schema_migrations`.

---

## 4. API Endpoints

### 4.1 Check Migration Status (`GET /api/v1/system/migrations/status`)
Lists all migration files, indicating which are applied and which are pending.

**cURL Request:**
```bash
curl -X GET https://api.nasven.com/api/v1/system/migrations/status
```

**Response Payload (HTTP 200 OK):**
```json
{
  "success": true,
  "data": {
    "total": 3,
    "appliedCount": 3,
    "pendingCount": 0,
    "migrations": [
      {
        "version": "0001",
        "name": "initial_core_schema",
        "applied": true,
        "appliedAt": "2026-10-24T18:00:00.000Z",
        "executionTimeMs": 42
      },
      {
        "version": "0002",
        "name": "add_composite_indexes",
        "applied": true,
        "appliedAt": "2026-10-24T18:00:01.000Z",
        "executionTimeMs": 18
      },
      {
        "version": "0003",
        "name": "add_maintenance_routines",
        "applied": true,
        "appliedAt": "2026-10-24T18:00:02.000Z",
        "executionTimeMs": 12
      }
    ]
  }
}
```

---

### 4.2 Apply Pending Migrations (`POST /api/v1/system/migrations/apply`)
Executes all pending migrations sequentially inside atomic transactions.

**Security:** Requires a superadmin JWT (`Authorization: Bearer <token>`) AND the
superadmin IP perimeter. The `X-Migration-Secret` header is an optional second
factor and is **never** committed to this repository — read it from the server
environment (`MIGRATION_ADMIN_SECRET`) when you need it.

**cURL Request:**
```bash
curl -X POST https://api.nasven.com/api/v1/system/migrations/apply \
  -H "Authorization: Bearer $NASVEN_SUPERADMIN_JWT"
# optional second factor:
#   -H "X-Migration-Secret: $MIGRATION_ADMIN_SECRET"
```

**Response Payload (HTTP 200 OK):**
```json
{
  "success": true,
  "message": "Successfully applied 1 database migration(s)",
  "data": {
    "appliedCount": 1,
    "appliedMigrations": [
      "0004_add_custom_crm_fields"
    ]
  }
}
```

---

### 4.3 List Organizations & Tenants (`GET /api/v1/system/tenants`)
Retrieves all registered organizations along with their subscription plan details. Protected by Superadmin JWT (`OWNER` role).

**cURL Request:**
```bash
curl -X GET https://api.nasven.com/api/v1/system/tenants \
  -H "Authorization: Bearer <SUPERADMIN_JWT>"
```

**Response Payload (HTTP 200 OK):**
```json
{
  "success": true,
  "data": {
    "total": 2,
    "tenants": [
      {
        "id": "00000000-0000-0000-0000-000000000001",
        "name": "NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED",
        "slug": "navasanganakah",
        "org_type": "ENTERPRISE",
        "is_active": true,
        "created_at": "2026-10-25T12:00:00.000Z",
        "plan_id": "plan_all_in_one_enterprise",
        "subscription_status": "ACTIVE"
      }
    ]
  }
}
```

---

### 4.4 Create New Organization/Tenant (`POST /api/v1/system/tenants`)
Creates a new school/gurukul/business organization together with its OWNER account, workspace and membership — one atomic onboarding flow. Restricted to Superadmin JWT only (`isSuperAdmin` claim enforced inside the controller).

**cURL Request:**
```bash
curl -X POST https://api.nasven.com/api/v1/system/tenants \
  -H "Authorization: Bearer <SUPERADMIN_JWT>" \
  -H "Content-Type: application/json" \
  -d '{
        "name": "Aadarsh Gurukul Raisen",
        "orgType": "SCHOOL",
        "ownerEmail": "principal@gurukul.com",
        "ownerName": "Acharya Ram Sharma",
        "ownerPassword": "SecurePass123",
        "ownerPhone": "+919811122233"
      }'
```

**Response Payload (HTTP 201 Created):**
```json
{
  "success": true,
  "message": "Organization \"Aadarsh Gurukul Raisen\" created with its OWNER account",
  "data": {
    "orgId": "41ddadd9-94f4-467e-afe4-34fa317749ca",
    "orgName": "Aadarsh Gurukul Raisen",
    "slug": "aadarsh-gurukul-raisen-xxxx",
    "orgType": "SCHOOL",
    "owner": {
      "userId": "usr_uuid",
      "email": "principal@gurukul.com",
      "fullName": "Acharya Ram Sharma",
      "role": "OWNER"
    }
  }
}
```

**Validation Errors:** `INVALID_INPUT` (400, missing fields), `WEAK_PASSWORD` (400), `FORBIDDEN` (403, non-superadmin), `CREATE_TENANT_FAILED` (400, duplicate slug/email).

The new OWNER can then sign in at `lms.nasven.com/login` and manage ONLY their organization's courses, members, teachers and students (strict org isolation).

---

### 4.5 Organization Verification Lifecycle (Multi-Org SaaS)

| Endpoint | Method | Purpose |
| :-- | :-- | :-- |
| `GET /api/v1/system/tenants/pending` | GET | Superadmin verification queue (PENDING orgs with owner details) |
| `POST /api/v1/system/tenants/:id/verify` | POST | Mark org `VERIFIED` (public marketplace unlock) |
| `POST /api/v1/system/tenants/:id/reject` | POST | Mark org `REJECTED` — body: `{ "reason": "..." }` |
| `POST /api/v1/system/tenants/:id/suspend` | POST | Deactivate org (`is_active = FALSE` — blocks login & marketplace) |
| `POST /api/v1/system/tenants/:id/activate` | POST | Reactivate org (`is_active = TRUE` — restores tenant operations) |

Sab endpoints Superadmin-only hain (`isSuperAdmin` claim enforced inside controllers). Verified orgs ke hi public courses marketplace me aate hain.

---

## 5. Automated CI/CD Quality Gate & Database Schema Symmetry Verifier

To prevent database schema drift, missing tables, or broken migrations from entering production, the GitHub Actions CI pipeline enforces automated verification.

### 5.1 Schema Drift & Match/Unmatch Verification (`scripts/ci/verify-database-schema.ts`)
Run locally or in CI:
```bash
npx tsx backend/scripts/ci/verify-database-schema.ts
```

**Audit Checks Performed:**
1. **Migration Completeness:** Verifies that all `backend/shared/database/migrations/*.sql` have been executed and recorded in `_schema_migrations`.
2. **Table Symmetry (Match/Unmatch):** Confirms that all core operational tables exist in PostgreSQL (`organizations`, `users`, `subscription_plans`, `lms_scholar_register`, `lms_transfer_certificates`, etc.).
3. **Multi-Tenancy Isolation (`org_id`):** Ensures that every operational table enforces `org_id` column for tenant isolation.
4. **Index Verification:** Validates that composite B-tree indexes defined in `indexes.sql` exist in PostgreSQL.

### 5.2 Rule 12 Modularity & Line-Limit Guard (`scripts/ci/check-file-limits.ts`)
```bash
npx tsx backend/scripts/ci/check-file-limits.ts
```
Scans all TypeScript source files in `backend/services/core-api/src/` to strictly enforce that no file exceeds the 250-line limit.

### 5.3 GitHub Actions Workflow (`.github/workflows/ci.yml`)
The workflow automatically runs on `push` to `main` and `feat/**`, as well as on all Pull Requests (`pull_request`), executing:
* Job 1: `code-quality` (ESLint, `tsc --noEmit`, `check-file-limits.ts`)
* Job 2: `database-schema-integrity` (Ephemeral PostgreSQL 17 container, migrations runner, schema symmetry verifier)
* Job 3: `api-integration-tests` (Live endpoint testing, subscription upgrades, TC anti-fraud verification, LMS marketplace)

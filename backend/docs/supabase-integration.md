---
title: "Archived: Phase 1 PostgreSQL / Supabase Architecture"
description: "Historical Phase 1 architecture record; superseded by the current NASVEN runtime and database policy."
---

> **Historical record only:** The architecture assertions and configuration examples below describe an earlier phase, not current deployment instructions. Rules 00 and 18 now specify external Neon PostgreSQL for the approved VPS backend; see the current [database documentation](/docs/database-schema), [migration documentation](/docs/enterprise-migrations), and [architecture roadmap](/docs/architecture-roadmap).

# Pure PostgreSQL Database Architecture (Supabase Now -> Linux VPS Later)

> [!CAUTION]
> **ARCHIVED / HISTORICAL DOCUMENTATION (PHASE 1 ONLY):**  
> This document details the legacy Phase 1 architecture used prior to VPS cutover.  
> Under **Rule 02.7 (Zero-Env Database Law)**, NASVEN runs **100% on dedicated Linux VPS with in-built local PostgreSQL (`127.0.0.1:5432`)**.  
> `DATABASE_URL` is permanently eliminated. Refer to [database-schema.md](file:///backend/docs/database-schema.md) and [enterprise-migrations.md](file:///backend/docs/enterprise-migrations.md) for authoritative database specifications.

**Company:** NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED  
**Brand:** NASVEN | **CIN:** U62011MP2026OPC087708  
**Architecture:** 100% Pure PostgreSQL Connection Pooling (`pg-pool`) | Zero SDKs | Zero Vendor Lock-In

---

## 1. Core Mandate: Pure PostgreSQL Exclusively
* **No Supabase SDKs:** The application codebase does NOT include `@supabase/supabase-js`, Supabase Auth, or Supabase Storage.
* **Direct Relational Protocol:** All communication runs directly over standard PostgreSQL TCP/SSL connection pooling (`pg-pool`) on port 6543 (transaction pooler) or 5432.
* **100% In-House Authentication:** Passwords hashed with Bcrypt (12 rounds), OTPs hashed with SHA-256, session tokens stored directly in PostgreSQL table `user_sessions`.

---

## 2. Environment Configuration (`.env`)
Only standard PostgreSQL environment variables are required:

```bash
# ==============================================================================
# Pure PostgreSQL Connection (Works on Supabase & Linux VPS identically)
# ==============================================================================
# Phase 1: Connect to Supabase Managed PostgreSQL
DATABASE_URL="postgres://postgres.[YOUR-PROJECT-REF]:[YOUR-PASSWORD]@aws-0-[REGION].pooler.supabase.com:6543/postgres?sslmode=require"
DATABASE_SSL="true"
DATABASE_POOL_MAX="20"
```

---

## 3. Initial Table Migration
Run standard PostgreSQL scripts directly via the Supabase SQL Editor:
1. Run `/shared/database/schema.sql` (Creates master tables, UUIDs, foreign keys, cascade rules, JSONB fields).
2. Run `/shared/database/indexes.sql` (Creates composite B-tree indexes for fast queries).
3. Run `/shared/database/cleanup-cron.sql` (Installs automated session & OTP purge function).

---

## 4. Zero-Code-Change Linux VPS Migration Protocol (Phase 2)
When moving from Supabase to a dedicated **Linux VPS** running native PostgreSQL:
1. Dump from Supabase PostgreSQL:
   ```bash
   pg_dump -h aws-0-[REGION].pooler.supabase.com -p 5432 -U postgres -d postgres > nasven_backup.sql
   ```
2. Restore to your Linux VPS PostgreSQL:
   ```bash
   psql -U postgres -d nasven_db < nasven_backup.sql
   ```
3. Update `.env` on your Linux VPS:
   ```bash
   DATABASE_URL="postgres://postgres:YourVpsPassword@localhost:5432/nasven_db"
   DATABASE_SSL="false"
   ```
4. Start the Node.js server:
   ```bash
   npm run start
   ```
**Result:** 100% seamless portability with **zero code modifications**.

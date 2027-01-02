# Nasven Central PostgreSQL Database Schema & Architecture

**Company:** NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED  
**Brand:** NASVEN | **CIN:** U62011MP2026OPC087708  
**Architecture:** Single Unified Multi-Tenant PostgreSQL Instance (Connection Pooled via `pg-pool`)  
**Status (`Rule 06 §4.5`, 2026-12-26):** `IMPLEMENTED` — canonical schema symmetry is checked by `backend/scripts/ci/verify-database-schema.ts` in CI; verify individual table prose below against `shared/database/schema.sql`.

---

## 1. Multi-Tenancy Principles
* Every transactional and operational table enforces an `org_id UUID NOT NULL` column referencing `organizations(id)`.
* Composite B-Tree indexes on `(org_id, created_at DESC)` and `(org_id, status)` ensure linear scale for millions of organizations.
* Dependent records (sessions, OTPs, mobile sync records) strictly enforce `ON DELETE CASCADE`.
* Core billing receipts (`billing_invoices`) enforce `ON DELETE RESTRICT` and are immutable financial records. The legacy `books_invoices` ledger and all other non-Vedic tables were dropped in Phase D4 by migration `0060`.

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
| `verification_status` | `VARCHAR(20)` | NOT NULL DEFAULT `'PENDING'` | `'PENDING'` / `'VERIFIED'` / `'REJECTED'` (Multi-Org SaaS lifecycle) |
| `verified_at` | `TIMESTAMPTZ` | NULL | When superadmin verified the org |
| `verified_by` | `UUID` | NULL | Superadmin user id who verified |
| `contact_email` | `VARCHAR(255)` | NULL | Organization contact email (verification) |
| `contact_phone` | `VARCHAR(30)` | NULL | Organization contact phone (verification) |
| `rejection_reason` | `VARCHAR(500)` | NULL | Why verification was rejected |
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
| `last_active_org_id` | `UUID` | NULL | Last active organization (multi-org session restore) |

### `organization_members`
| Column | Type | Constraints | Description |
|---|---|---|---|
| `id` | `UUID` | PRIMARY KEY | Membership Identifier |
| `org_id` | `UUID` | FK `organizations(id)` ON DELETE CASCADE | Target Organization |
| `user_id` | `UUID` | FK `users(id)` ON DELETE CASCADE | Associated User |
| `role` | `VARCHAR(50)` | NOT NULL DEFAULT `'MEMBER'` | `'OWNER'`, `'ADMIN'`, `'MANAGER'`, `'STAFF'`, `'STUDENT'` |
| `permissions` | `JSONB` | NOT NULL DEFAULT `'[]'` | Granular permission scopes |

### `lms_courses` (Marketplace & Curriculum)
| Column | Type | Constraints | Description |
|---|---|---|---|
| `course_id` | `VARCHAR(64)` | PRIMARY KEY | Course Identifier |
| `org_id` | `VARCHAR(64)` | NOT NULL | Hosting Institution ID |
| `title` | `VARCHAR(255)` | NOT NULL | Course Title |
| `visibility` | `VARCHAR(16)` | NOT NULL DEFAULT `'PUBLIC'` | `'PUBLIC'` (Global Marketplace) or `'PRIVATE'` (Institution only) |
| `price` | `NUMERIC(10,2)` | NOT NULL DEFAULT `0.00` | Retail price |
| `discount_price` | `NUMERIC(10,2)` | NULLABLE | Promotional discounted price |
| `currency` | `VARCHAR(3)` | NOT NULL DEFAULT `'INR'` | Currency ISO code |
| `is_free` | `BOOLEAN` | NOT NULL DEFAULT `TRUE` | Free enrollment flag |
| `is_published` | `BOOLEAN` | NOT NULL DEFAULT `TRUE` | Published for enrollment |

### `lms_batches` (Classes & Sections)
| Column | Type | Constraints | Description |
|---|---|---|---|
| `batch_id` | `VARCHAR(64)` | PRIMARY KEY | Batch Identifier |
| `org_id` | `VARCHAR(64)` | NOT NULL | School / Gurukul ID |
| `name` | `VARCHAR(128)` | NOT NULL | Class name (e.g. Class 10 - Section A) |
| `grade_level` | `VARCHAR(64)` | NOT NULL | Grade / Level |
| `academic_year` | `VARCHAR(32)` | NOT NULL DEFAULT `'2026-2027'` | Academic session |
| `room_number` | `VARCHAR(32)` | NULLABLE | Assigned classroom |
| `capacity` | `INTEGER` | NOT NULL DEFAULT `40` | Maximum student capacity |

### `lms_batch_students` (School Student Enrollment & Roll Info)
| Column | Type | Constraints | Description |
|---|---|---|---|
| `id` | `VARCHAR(64)` | PRIMARY KEY | Enrollment Identifier |
| `batch_id` | `VARCHAR(64)` | FK `lms_batches(batch_id)` ON DELETE CASCADE | Associated Class Batch |
| `student_id` | `VARCHAR(64)` | NOT NULL | Student User ID |
| `roll_number` | `VARCHAR(64)` | NULLABLE | Student Class Roll Number |
| `admission_number` | `VARCHAR(64)` | NULLABLE | Permanent School Admission No |
| `guardian_name` | `VARCHAR(128)` | NULLABLE | Parent / Guardian Name |
| `guardian_phone` | `VARCHAR(20)` | NULLABLE | Parent Contact Number |

### `lms_daily_attendance` (Daily Class Attendance)
| Column | Type | Constraints | Description |
|---|---|---|---|
| `attendance_id` | `VARCHAR(64)` | PRIMARY KEY | Attendance Record ID |
| `batch_id` | `VARCHAR(64)` | FK `lms_batches(batch_id)` ON DELETE CASCADE | Class Batch |
| `student_id` | `VARCHAR(64)` | NOT NULL | Student User ID |
| `attendance_date` | `DATE` | NOT NULL DEFAULT `CURRENT_DATE` | Date of attendance |
| `status` | `VARCHAR(16)` | NOT NULL DEFAULT `'PRESENT'` | `'PRESENT'`, `'ABSENT'`, `'LEAVE'`, `'LATE'` |
| `remarks` | `TEXT` | NULLABLE | Teacher remarks |

### `lms_timetable_slots` (Period Routine & Scheduling)
| Column | Type | Constraints | Description |
|---|---|---|---|
| `slot_id` | `VARCHAR(64)` | PRIMARY KEY | Slot Identifier |
| `batch_id` | `VARCHAR(64)` | FK `lms_batches(batch_id)` ON DELETE CASCADE | Class Batch |
| `day_of_week` | `VARCHAR(16)` | NOT NULL | Day (e.g. `'MONDAY'`) |
| `period_number` | `INTEGER` | NOT NULL | Period order (1, 2, 3...) |
| `start_time` | `VARCHAR(8)` | NOT NULL | Start time (`'09:00'`) |
| `end_time` | `VARCHAR(8)` | NOT NULL | End time (`'09:45'`) |
| `subject_name` | `VARCHAR(128)` | NOT NULL | Subject Title |
| `teacher_name` | `VARCHAR(128)` | NULLABLE | Assigned Teacher |

### `lms_exam_grades` (Examinations & Report Cards)
| Column | Type | Constraints | Description |
|---|---|---|---|
| `grade_id` | `VARCHAR(64)` | PRIMARY KEY | Grade Record Identifier |
| `batch_id` | `VARCHAR(64)` | FK `lms_batches(batch_id)` ON DELETE CASCADE | Class Batch |
| `student_id` | `VARCHAR(64)` | NOT NULL | Student User ID |
| `exam_name` | `VARCHAR(128)` | NOT NULL | Exam Title (e.g. `'Mid-Term Examination'`) |
| `subject_name` | `VARCHAR(128)` | NOT NULL | Subject Title |
| `max_marks` | `NUMERIC(6,2)` | NOT NULL DEFAULT `100.00` | Maximum marks |
| `marks_obtained` | `NUMERIC(6,2)` | NOT NULL DEFAULT `0.00` | Scored marks |
| `grade_letter` | `VARCHAR(8)` | NULLABLE | Grade letter (`'A+'`, `'A'`, etc.) |

### `lms_school_announcements` (Notice Board)
| Column | Type | Constraints | Description |
|---|---|---|---|
| `announcement_id` | `VARCHAR(64)` | PRIMARY KEY | Announcement Identifier |
| `org_id` | `VARCHAR(64)` | NOT NULL | School / Gurukul Org ID |
| `batch_id` | `VARCHAR(64)` | FK `lms_batches(batch_id)` ON DELETE CASCADE | Optional target batch |
| `title` | `VARCHAR(255)` | NOT NULL | Circular / Notice Title |
| `content` | `TEXT` | NOT NULL | Notice Description |
| `priority` | `VARCHAR(16)` | NOT NULL DEFAULT `'NORMAL'` | `'LOW'`, `'NORMAL'`, `'HIGH'`, `'URGENT'` |

### `lms_scholar_register` (Statutory Student Scholar Register / दाखिल-खारिज)
| Column | Type | Constraints | Description |
|---|---|---|---|
| `scholar_id` | `VARCHAR(64)` | PRIMARY KEY | Internal Scholar Identifier |
| `org_id` | `VARCHAR(64)` | NOT NULL | Institution ID |
| `scholar_number` | `VARCHAR(64)` | NOT NULL | Sequential SR / GR Register No |
| `udise_pen_number` | `VARCHAR(32)` | NULLABLE | UDISE+ Permanent Education Number |
| `samagra_id` | `VARCHAR(32)` | NULLABLE | State Student ID |
| `family_id` | `VARCHAR(32)` | NULLABLE | State Family ID |
| `first_name` | `VARCHAR(128)` | NOT NULL | Student First Name |
| `last_name` | `VARCHAR(128)` | NULLABLE | Student Last Name |
| `father_name` | `VARCHAR(128)` | NOT NULL | Father's Full Name |
| `mother_name` | `VARCHAR(128)` | NOT NULL | Mother's Full Name |
| `date_of_birth` | `DATE` | NOT NULL | Date of Birth in figures |
| `dob_in_words` | `VARCHAR(255)` | NULLABLE | Date of Birth in words |
| `status` | `VARCHAR(32)` | NOT NULL DEFAULT `'STUDYING'` | `'STUDYING'`, `'TC_ISSUED'`, `'STRUCK_OFF'`, `'ALUMNI'` |

### `lms_transfer_certificates` (Transfer Certificate / TC Master)
| Column | Type | Constraints | Description |
|---|---|---|---|
| `tc_id` | `VARCHAR(64)` | PRIMARY KEY | TC Identifier |
| `org_id` | `VARCHAR(64)` | NOT NULL | School ID |
| `scholar_id` | `VARCHAR(64)` | FK `lms_scholar_register(scholar_id)` | Linked Scholar |
| `tc_number` | `VARCHAR(64)` | NOT NULL | Sequential TC Number (e.g. `TC/2026/0001`) |
| `issue_date` | `DATE` | NOT NULL | Official issue date |
| `date_of_leaving` | `DATE` | NOT NULL | Leaving date |
| `reason_for_leaving` | `TEXT` | NOT NULL | Formal reason |
| `is_dues_cleared` | `BOOLEAN` | NOT NULL DEFAULT `TRUE` | Dues clearance confirmation |
| `verification_hash` | `VARCHAR(128)` | NOT NULL | SHA-256 for public QR anti-fraud verification |
| `status` | `VARCHAR(32)` | NOT NULL DEFAULT `'ISSUED'` | `'APPLIED'`, `'APPROVED'`, `'ISSUED'`, `'CANCELLED'` |

### `lms_student_certificates` (Character & Bonafide Certificates)
| Column | Type | Constraints | Description |
|---|---|---|---|
| `certificate_id` | `VARCHAR(64)` | PRIMARY KEY | Certificate Identifier |
| `org_id` | `VARCHAR(64)` | NOT NULL | School ID |
| `scholar_id` | `VARCHAR(64)` | FK `lms_scholar_register(scholar_id)` | Linked Scholar |
| `certificate_type` | `VARCHAR(64)` | NOT NULL | `'CHARACTER'`, `'BONAFIDE'`, `'FEE_STRUCTURE'` |
| `certificate_number` | `VARCHAR(64)` | NOT NULL | Sequential Certificate Number |
| `verification_hash` | `VARCHAR(128)` | NOT NULL | SHA-256 Verification Hash |

### `subscription_plans` (Vedic Plan Definitions, Migration `0059`)
| Column | Type | Constraints | Description |
|---|---|---|---|
| `plan_id` | `VARCHAR(64)` | PRIMARY KEY | Stable plan identifier (e.g. `plan_vedic_jyotish_pro`) |
| `name` | `VARCHAR(128)` | NOT NULL | Display name |
| `slug` | `VARCHAR(64)` | NOT NULL UNIQUE | Programmatic identifier (`jyotish-pro`, `vedic-master-suite`) |
| `module_scope` | `VARCHAR(32)` | NOT NULL DEFAULT `'ALL_IN_ONE'` | `'ASTROLOGY'`, `'YAGYA'`, `'VEDIC_OS'`, `'ALL_IN_ONE'` |
| `description` | `TEXT` | NULLABLE | Customer-facing description |
| `price_monthly` | `NUMERIC(10,2)` | NOT NULL DEFAULT `0.00` | Monthly price |
| `price_yearly` | `NUMERIC(10,2)` | NOT NULL DEFAULT `0.00` | Yearly price |
| `currency` | `VARCHAR(3)` | NOT NULL DEFAULT `'INR'` | ISO 4217 currency code |
| `max_users` | `INTEGER` | NOT NULL DEFAULT `5` | Core member quota (`-1` = unlimited) |
| `max_students` | `INTEGER` | NOT NULL DEFAULT `50` | Retired LMS quota retained for compatibility |
| `max_courses` | `INTEGER` | NOT NULL DEFAULT `2` | Retired LMS quota retained for compatibility |
| `max_storage_mb` | `INTEGER` | NOT NULL DEFAULT `1024` | Storage quota in MB |
| `features` | `JSONB` | NOT NULL DEFAULT `'{}'` | Feature flags (`astrology_api_access`, `custom_smtp_server`, …) |
| `is_active` | `BOOLEAN` | NOT NULL DEFAULT `TRUE` | Active / purchasable flag |
| `is_public` | `BOOLEAN` | NOT NULL DEFAULT `TRUE` | Visible on the public pricing catalog |
| `sort_order` | `INTEGER` | NOT NULL DEFAULT `0` | Catalog ordering (legacy plans use 90/91) |
| `created_at` | `TIMESTAMPTZ` | NOT NULL DEFAULT `CURRENT_TIMESTAMP` | Creation timestamp |
| `updated_at` | `TIMESTAMPTZ` | NOT NULL DEFAULT `CURRENT_TIMESTAMP` | Update timestamp |

### `organization_subscriptions` (Tenant Subscription State & Overrides)
| Column | Type | Constraints | Description |
|---|---|---|---|
| `id` | `UUID` | PRIMARY KEY DEFAULT `gen_random_uuid()` | Subscription Record ID |
| `org_id` | `UUID` | FK `organizations(id)` ON DELETE CASCADE | Subscribed Organization |
| `plan_id` | `VARCHAR(64)` | FK `subscription_plans(plan_id)` | Linked Plan |
| `status` | `VARCHAR(32)` | NOT NULL DEFAULT `'ACTIVE'` | `'ACTIVE'`, `'TRIAL'`, `'PAST_DUE'`, `'CANCELLED'` |
| `billing_cycle` | `VARCHAR(16)` | NOT NULL DEFAULT `'MONTHLY'` | `'MONTHLY'`, `'YEARLY'`, `'LIFETIME'` |
| `current_period_start` | `TIMESTAMPTZ` | NOT NULL DEFAULT `CURRENT_TIMESTAMP` | Current billing period start |
| `current_period_end` | `TIMESTAMPTZ` | NULLABLE | Current billing period end |
| `custom_features_override` | `JSONB` | NULLABLE DEFAULT `'{}'` | Tenant-specific feature overrides |
| `auto_renew` | `BOOLEAN` | NOT NULL DEFAULT `TRUE` | Automatic renewal flag |
| `created_at` | `TIMESTAMPTZ` | NOT NULL DEFAULT `CURRENT_TIMESTAMP` | Creation timestamp |
| `updated_at` | `TIMESTAMPTZ` | NOT NULL DEFAULT `CURRENT_TIMESTAMP` | Update timestamp |

Unique: `(org_id, plan_id)`.

### `billing_invoices` (Core Subscription & GST Receipts, Migration 0058)
| Column | Type | Constraints | Description |
|---|---|---|---|
| `id` | `UUID` | PRIMARY KEY DEFAULT `gen_random_uuid()` | Receipt Identifier |
| `org_id` | `UUID` | NOT NULL FK `organizations(id)` ON DELETE RESTRICT | Billed Organization |
| `invoice_number` | `VARCHAR(80)` | NOT NULL, UNIQUE `(org_id, invoice_number)` | Human-readable receipt number |
| `customer_name` | `VARCHAR(150)` | NOT NULL | Billed customer / tenant name |
| `customer_email` | `VARCHAR(150)` | NULL | Receipt delivery email |
| `subtotal_amount` | `NUMERIC(14,2)` | NOT NULL DEFAULT `0.00` | Plan amount before tax |
| `tax_amount` | `NUMERIC(14,2)` | NOT NULL DEFAULT `0.00` | GST component (18% of plan amount) |
| `total_amount` | `NUMERIC(14,2)` | NOT NULL DEFAULT `0.00` | Invoice total (unchanged legacy semantics) |
| `paid_amount` | `NUMERIC(14,2)` | NOT NULL DEFAULT `0.00` | Amount received |
| `currency` | `VARCHAR(10)` | NOT NULL DEFAULT `'INR'` | ISO 4217 currency |
| `status` | `VARCHAR(30)` | NOT NULL DEFAULT `'DRAFT'` | `DRAFT` / `ISSUED` / `PARTIALLY_PAID` / `PAID` / `CANCELLED` |
| `line_items` | `JSONB` | NOT NULL DEFAULT `'[]'` | Receipt line items |
| `source_module` | `VARCHAR(50)` | NOT NULL DEFAULT `'subscriptions'` | Producing module |
| `source_ref_id` | `VARCHAR(100)` | NULL | Source record (e.g. subscription id) |
| `payment_method` | `VARCHAR(50)` | NULL | `ONLINE`, `BANK_TRANSFER`, etc. |
| `paid_at` | `TIMESTAMPTZ` | NULL | Payment timestamp |
| `created_at` | `TIMESTAMPTZ` | NOT NULL DEFAULT `CURRENT_TIMESTAMP` | Creation timestamp |
| `updated_at` | `TIMESTAMPTZ` | NOT NULL DEFAULT `CURRENT_TIMESTAMP` | Update timestamp |

Indexes: `idx_billing_invoices_org_created`, `idx_billing_invoices_org_status`, `idx_billing_invoices_source`.

### `organization_smtp_settings` (Dual-Zone In-House Tenant SMTP)
| Column | Type | Constraints | Description |
|---|---|---|---|
| `id` | `VARCHAR(64)` | PRIMARY KEY | SMTP Record ID |
| `org_id` | `UUID` | UNIQUE FK `organizations(id)` ON DELETE CASCADE | Owning Organization |
| `smtp_host` | `VARCHAR(255)` | NOT NULL | Tenant SMTP Server Hostname |
| `smtp_port` | `INTEGER` | NOT NULL DEFAULT `587` | Port (587, 465, 25) |
| `smtp_secure` | `BOOLEAN` | NOT NULL DEFAULT `FALSE` | SSL/TLS Direct handshake |
| `smtp_user` | `VARCHAR(255)` | NOT NULL | SMTP Auth Username |
| `smtp_pass_encrypted` | `TEXT` | NOT NULL | AES-256-GCM Encrypted Password (IV + AuthTag + Cipher) |
| `from_email` | `VARCHAR(255)` | NOT NULL | Sender Email Address |
| `from_name` | `VARCHAR(255)` | NOT NULL | Sender Display Name |
| `is_verified` | `BOOLEAN` | NOT NULL DEFAULT `FALSE` | Handshake verified flag |
| `last_tested_at` | `TIMESTAMPTZ` | NULLABLE | Timestamp of last successful test ping |

### `system_jobs` (Heavy Worker Jobs)
| Column | Type | Constraints | Description |
|---|---|---|---|
| `id` | `UUID` | PRIMARY KEY | Job id (also the Cloud Task name `job-<id>`) |
| `org_id` | `UUID` | NOT NULL FK `organizations(id)` ON DELETE CASCADE | Owning Organization |
| `job_type` | `VARCHAR(80)` | NOT NULL | `PDF_INVOICE`, `PDF_REPORT`, `ASTROLOGY_*`, ... |
| `status` | `VARCHAR(30)` | NOT NULL DEFAULT `'PENDING'` | `PENDING` / `FAILED` / `COMPLETED` (`COMPLETED` is terminal) |
| `payload` | `JSONB` | NOT NULL DEFAULT `'{}'` | Server-built payload (`ownerUserId`, `isPublicReport`) |
| `result` | `JSONB` | NOT NULL DEFAULT `'{}'` | Worker result (storage key, file name) |
| `output_file_id` | `UUID` | NULL FK `media_files(id)` ON DELETE SET NULL | Registered output, set once |
| `error_message` | `TEXT` | NULL | Failure reason |
| `claim_token` | `TEXT` | NULL | Fencing token of the current worker attempt (migration 0112). Cleared by the reconciler |
| `lease_expires_at` | `TIMESTAMPTZ` | NULL | End of the current claim lease. A live lease blocks a second claim |
| `attempt` | `INTEGER` | NOT NULL DEFAULT `0` | Claim counter. It is part of the output object key, so an attempt never overwrites another |
| `output_sha256` | `CHAR(64)` | NULL | SHA-256 of the output PDF reported by the worker, recorded once |
| `output_size` | `BIGINT` | NULL | Size in bytes of the output PDF |
| `entitlement_source` | `VARCHAR(20)` | NULL | `razorpay` or `zoho`: which payment paid for this job (migration 0115). NULL for unpaid jobs and superadmin jobs |
| `entitlement_order_id` | `UUID` | NULL | `razorpay_orders.id` or `zoho_payment_sessions.id` that paid for this job. No FK, because it points at one of two tables |
| `entitlement_returned_at` | `TIMESTAMPTZ` | NULL | Idempotent marker that the unit was given back (set once by returnReportUnit, cleared when a late success re-takes the unit) |
| `created_at` | `TIMESTAMPTZ` | NOT NULL DEFAULT `CURRENT_TIMESTAMP` | Creation timestamp |
| `updated_at` | `TIMESTAMPTZ` | NOT NULL DEFAULT `CURRENT_TIMESTAMP` | Update timestamp |

Indexes: `idx_jobs_org_created`, `idx_jobs_status_type`. Migration `0112_system_jobs_claim_fencing.sql` only adds the five nullable or defaulted columns. Migration `0115_report_entitlement_units.sql` adds the three `entitlement_*` columns.

### Report units on `razorpay_orders` and `zoho_payment_sessions` (migration 0115)
| Column | Type | Constraints | Description |
|---|---|---|---|
| `entitlement_units_total` | `INTEGER` | NOT NULL DEFAULT `2` | Deep Report PDFs this payment buys (`payment_products.notes.report_units`, default 2) |
| `entitlement_units_used` | `INTEGER` | NOT NULL DEFAULT `0` | Units consumed by `createReportJob`. CHECK `0 <= used <= total` |
| `refunded_at` | `TIMESTAMPTZ` | NULL | Set when the payment is refunded. Such a row is never consumed |

Partial indexes `idx_razorpay_orders_units_open` and `idx_zoho_sessions_units_open` on `(user_id, product_ref, created_at) WHERE status = 'PAID' AND refunded_at IS NULL`. Backfill: existing rows get total 2, used 0, because past jobs cannot be tied to a payment. Only rows with `product_ref = 'astro_deep_report'` are consumed.

---

## 3. Maintenance Routine (`cleanup-cron.sql`)
A daily automated routine purges expired OTPs (`expires_at < NOW()`), stale sessions, and completed `system_jobs` older than 30 days to optimize database quotas.

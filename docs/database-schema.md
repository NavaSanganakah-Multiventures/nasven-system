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

---

## 3. Maintenance Routine (`cleanup-cron.sql`)
A daily automated routine purges expired OTPs (`expires_at < NOW()`), stale sessions, and completed `system_jobs` older than 30 days to optimize database quotas.

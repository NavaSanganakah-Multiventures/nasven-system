-- ==============================================================================
-- Migration: 0011_lms_marketplace_and_school_management.sql
-- Description: Marketplace Public/Private Courses & Full School Management System
-- ==============================================================================

-- 1. Extend lms_courses with Marketplace & Visibility Columns
ALTER TABLE lms_courses 
  ADD COLUMN IF NOT EXISTS visibility VARCHAR(16) NOT NULL DEFAULT 'PUBLIC',
  ADD COLUMN IF NOT EXISTS price NUMERIC(10,2) NOT NULL DEFAULT 0.00,
  ADD COLUMN IF NOT EXISTS discount_price NUMERIC(10,2),
  ADD COLUMN IF NOT EXISTS currency VARCHAR(3) NOT NULL DEFAULT 'INR',
  ADD COLUMN IF NOT EXISTS is_free BOOLEAN NOT NULL DEFAULT TRUE;

CREATE INDEX IF NOT EXISTS idx_courses_marketplace 
  ON lms_courses (visibility, is_published, created_at DESC);

-- 2. School Batches / Classes / Sections
CREATE TABLE IF NOT EXISTS lms_batches (
    batch_id VARCHAR(64) PRIMARY KEY,
    org_id VARCHAR(64) NOT NULL,
    workspace_id VARCHAR(64) NOT NULL DEFAULT 'ws_default',
    name VARCHAR(128) NOT NULL,
    grade_level VARCHAR(64) NOT NULL,
    academic_year VARCHAR(32) NOT NULL DEFAULT '2026-2027',
    room_number VARCHAR(32),
    class_teacher_id VARCHAR(64),
    class_teacher_name VARCHAR(128),
    capacity INTEGER NOT NULL DEFAULT 40,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_batches_org_active 
  ON lms_batches (org_id, is_active, academic_year);

-- 3. Batch Students (Student School Enrollment, Roll No, Guardian Info)
CREATE TABLE IF NOT EXISTS lms_batch_students (
    id VARCHAR(64) PRIMARY KEY,
    org_id VARCHAR(64) NOT NULL,
    batch_id VARCHAR(64) NOT NULL REFERENCES lms_batches(batch_id) ON DELETE CASCADE,
    student_id VARCHAR(64) NOT NULL,
    roll_number VARCHAR(64),
    admission_number VARCHAR(64),
    guardian_name VARCHAR(128),
    guardian_phone VARCHAR(20),
    guardian_email VARCHAR(128),
    date_of_birth DATE,
    blood_group VARCHAR(8),
    address TEXT,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    enrolled_date DATE NOT NULL DEFAULT CURRENT_DATE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT uq_batch_student UNIQUE (batch_id, student_id)
);

CREATE INDEX IF NOT EXISTS idx_batch_students_student 
  ON lms_batch_students (student_id, org_id);

CREATE INDEX IF NOT EXISTS idx_batch_students_roll 
  ON lms_batch_students (org_id, roll_number);

-- 4. School Daily Attendance
CREATE TABLE IF NOT EXISTS lms_daily_attendance (
    attendance_id VARCHAR(64) PRIMARY KEY,
    org_id VARCHAR(64) NOT NULL,
    batch_id VARCHAR(64) NOT NULL REFERENCES lms_batches(batch_id) ON DELETE CASCADE,
    student_id VARCHAR(64) NOT NULL,
    attendance_date DATE NOT NULL DEFAULT CURRENT_DATE,
    status VARCHAR(16) NOT NULL DEFAULT 'PRESENT',
    remarks TEXT,
    marked_by_user_id VARCHAR(64),
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT uq_daily_attendance UNIQUE (batch_id, student_id, attendance_date)
);

CREATE INDEX IF NOT EXISTS idx_daily_attendance_batch_date 
  ON lms_daily_attendance (batch_id, attendance_date);

CREATE INDEX IF NOT EXISTS idx_daily_attendance_student 
  ON lms_daily_attendance (student_id, attendance_date DESC);

-- 5. Timetable Slots (Class Routine & Periods)
CREATE TABLE IF NOT EXISTS lms_timetable_slots (
    slot_id VARCHAR(64) PRIMARY KEY,
    org_id VARCHAR(64) NOT NULL,
    batch_id VARCHAR(64) NOT NULL REFERENCES lms_batches(batch_id) ON DELETE CASCADE,
    day_of_week VARCHAR(16) NOT NULL,
    period_number INTEGER NOT NULL,
    start_time VARCHAR(8) NOT NULL,
    end_time VARCHAR(8) NOT NULL,
    subject_name VARCHAR(128) NOT NULL,
    teacher_name VARCHAR(128),
    teacher_id VARCHAR(64),
    room_number VARCHAR(32),
    course_id VARCHAR(64) REFERENCES lms_courses(course_id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT uq_timetable_period UNIQUE (batch_id, day_of_week, period_number)
);

CREATE INDEX IF NOT EXISTS idx_timetable_batch_day 
  ON lms_timetable_slots (batch_id, day_of_week, period_number);

-- 6. Exam Grades (Report Card & Subject Marks)
CREATE TABLE IF NOT EXISTS lms_exam_grades (
    grade_id VARCHAR(64) PRIMARY KEY,
    org_id VARCHAR(64) NOT NULL,
    batch_id VARCHAR(64) NOT NULL REFERENCES lms_batches(batch_id) ON DELETE CASCADE,
    student_id VARCHAR(64) NOT NULL,
    exam_name VARCHAR(128) NOT NULL,
    subject_name VARCHAR(128) NOT NULL,
    max_marks NUMERIC(6,2) NOT NULL DEFAULT 100.00,
    marks_obtained NUMERIC(6,2) NOT NULL DEFAULT 0.00,
    grade_letter VARCHAR(8),
    teacher_remarks TEXT,
    exam_date DATE NOT NULL DEFAULT CURRENT_DATE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_exam_grades_student 
  ON lms_exam_grades (student_id, exam_name);

CREATE INDEX IF NOT EXISTS idx_exam_grades_batch 
  ON lms_exam_grades (batch_id, exam_name);

-- 7. School Announcements & Circulars (Notice Board)
CREATE TABLE IF NOT EXISTS lms_school_announcements (
    announcement_id VARCHAR(64) PRIMARY KEY,
    org_id VARCHAR(64) NOT NULL,
    batch_id VARCHAR(64) REFERENCES lms_batches(batch_id) ON DELETE CASCADE,
    title VARCHAR(255) NOT NULL,
    content TEXT NOT NULL,
    priority VARCHAR(16) NOT NULL DEFAULT 'NORMAL',
    author_name VARCHAR(128) NOT NULL,
    author_id VARCHAR(64),
    published_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    expires_at TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS idx_announcements_org_date 
  ON lms_school_announcements (org_id, published_at DESC);

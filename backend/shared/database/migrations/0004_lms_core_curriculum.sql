-- ==============================================================================
-- Migration: 0004_lms_core_curriculum.sql
-- Description: Core LMS Student Profiles, Courses Master, Modules, Lessons & Progress
-- ==============================================================================

-- 1. STUDENT PROFILES & RBAC EXTENSION
CREATE TABLE IF NOT EXISTS lms_student_profiles (
    student_id VARCHAR(64) PRIMARY KEY,
    org_id VARCHAR(64) NOT NULL,
    workspace_id VARCHAR(64) NOT NULL,
    full_name VARCHAR(128) NOT NULL,
    email VARCHAR(128) NOT NULL,
    phone VARCHAR(20),
    avatar_url VARCHAR(512),
    bio TEXT,
    timezone VARCHAR(64) DEFAULT 'Asia/Kolkata',
    preferred_language VARCHAR(32) DEFAULT 'hi',
    current_grade_level VARCHAR(64),
    target_exam_goal VARCHAR(128),
    is_active BOOLEAN DEFAULT true,
    metadata JSONB DEFAULT '{}'::jsonb,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_student_tenant ON lms_student_profiles(org_id, workspace_id, email);

-- 2. COURSES MASTER
DROP TABLE IF EXISTS lms_courses CASCADE;
CREATE TABLE lms_courses (
    course_id VARCHAR(64) PRIMARY KEY,
    org_id VARCHAR(64) NOT NULL,
    workspace_id VARCHAR(64) NOT NULL,
    title VARCHAR(255) NOT NULL,
    slug VARCHAR(255) NOT NULL,
    subtitle VARCHAR(255),
    description TEXT,
    thumbnail_url VARCHAR(512),
    trailer_video_url VARCHAR(512),
    instructor_name VARCHAR(128) NOT NULL,
    instructor_title VARCHAR(128),
    category VARCHAR(64) NOT NULL DEFAULT 'vedic_science',
    difficulty_level VARCHAR(32) NOT NULL DEFAULT 'all_levels',
    language VARCHAR(32) DEFAULT 'hi',
    estimated_hours NUMERIC(6, 2) DEFAULT 0.0,
    total_lessons_count INT DEFAULT 0,
    total_quizzes_count INT DEFAULT 0,
    enrollment_count INT DEFAULT 0,
    average_rating NUMERIC(3, 2) DEFAULT 5.0,
    is_published BOOLEAN DEFAULT false,
    published_at TIMESTAMP WITH TIME ZONE,
    tags JSONB DEFAULT '[]'::jsonb,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT uq_course_tenant_slug UNIQUE (org_id, workspace_id, slug)
);

CREATE INDEX IF NOT EXISTS idx_courses_published ON lms_courses(org_id, workspace_id, is_published, category);

-- 3. COURSE MODULES & CHAPTERS
CREATE TABLE IF NOT EXISTS lms_course_modules (
    module_id VARCHAR(64) PRIMARY KEY,
    course_id VARCHAR(64) NOT NULL REFERENCES lms_courses(course_id) ON DELETE CASCADE,
    org_id VARCHAR(64) NOT NULL,
    workspace_id VARCHAR(64) NOT NULL,
    title VARCHAR(255) NOT NULL,
    description TEXT,
    order_index INT NOT NULL DEFAULT 1,
    estimated_minutes INT DEFAULT 0,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_modules_course_order ON lms_course_modules(course_id, order_index ASC);

-- 4. COURSE LESSONS & MEDIA
CREATE TABLE IF NOT EXISTS lms_course_lessons (
    lesson_id VARCHAR(64) PRIMARY KEY,
    module_id VARCHAR(64) NOT NULL REFERENCES lms_course_modules(module_id) ON DELETE CASCADE,
    course_id VARCHAR(64) NOT NULL REFERENCES lms_courses(course_id) ON DELETE CASCADE,
    org_id VARCHAR(64) NOT NULL,
    workspace_id VARCHAR(64) NOT NULL,
    title VARCHAR(255) NOT NULL,
    content_type VARCHAR(32) NOT NULL,
    media_url VARCHAR(512),
    duration_seconds INT DEFAULT 0,
    article_markdown TEXT,
    order_index INT NOT NULL DEFAULT 1,
    is_free_preview BOOLEAN DEFAULT false,
    is_mandatory BOOLEAN DEFAULT true,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_lessons_module_order ON lms_course_lessons(module_id, order_index ASC);
CREATE INDEX IF NOT EXISTS idx_lessons_course_id ON lms_course_lessons(course_id);

-- 5. COURSE ENROLLMENTS
CREATE TABLE IF NOT EXISTS lms_enrollments (
    enrollment_id VARCHAR(64) PRIMARY KEY,
    student_id VARCHAR(64) NOT NULL,
    course_id VARCHAR(64) NOT NULL REFERENCES lms_courses(course_id) ON DELETE CASCADE,
    org_id VARCHAR(64) NOT NULL,
    workspace_id VARCHAR(64) NOT NULL,
    enrolled_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    completion_percentage NUMERIC(5, 2) DEFAULT 0.00,
    status VARCHAR(32) DEFAULT 'active',
    last_studied_lesson_id VARCHAR(64),
    last_accessed_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    certificate_id VARCHAR(64),
    certificate_issued_at TIMESTAMP WITH TIME ZONE,
    CONSTRAINT uq_student_course_enrollment UNIQUE (student_id, course_id)
);

CREATE INDEX IF NOT EXISTS idx_enrollment_lookup ON lms_enrollments(org_id, workspace_id, student_id, status);

-- 6. LESSON & MODULE PROGRESS TRACKING
CREATE TABLE IF NOT EXISTS lms_lesson_progress (
    progress_id VARCHAR(64) PRIMARY KEY,
    student_id VARCHAR(64) NOT NULL,
    course_id VARCHAR(64) NOT NULL REFERENCES lms_courses(course_id) ON DELETE CASCADE,
    module_id VARCHAR(64) NOT NULL REFERENCES lms_course_modules(module_id) ON DELETE CASCADE,
    lesson_id VARCHAR(64) NOT NULL REFERENCES lms_course_lessons(lesson_id) ON DELETE CASCADE,
    org_id VARCHAR(64) NOT NULL,
    workspace_id VARCHAR(64) NOT NULL,
    watched_seconds INT DEFAULT 0,
    total_seconds INT DEFAULT 0,
    is_completed BOOLEAN DEFAULT false,
    completion_timestamp TIMESTAMP WITH TIME ZONE,
    last_playback_position INT DEFAULT 0,
    notes_count INT DEFAULT 0,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT uq_student_lesson_progress UNIQUE (student_id, lesson_id)
);

CREATE INDEX IF NOT EXISTS idx_progress_student_course ON lms_lesson_progress(student_id, course_id, is_completed);

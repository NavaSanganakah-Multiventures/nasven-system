# ADITYANVESHAN SWADHYAYA VEDIKA (आदित्यान्वेषण स्वाध्याय वेदिका)
## Comprehensive PostgreSQL Enterprise Schema Specification
**Target Platform:** Distributed Microservices Architecture (Zoho Catalyst Datastore ZCQL / Cloud SQL / AWS RDS PostgreSQL)  
**Brand / Organization:** NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED (NASVEN)  
**Data Residency & Compliance:** DPDP Act 2023 Compliant • Hosted in India Data Center (IN-DC)  
**Tenant Model:** Strict Workspace & Org Isolation (`org_id`, `workspace_id`)

---

## 1. Microservices Architecture Overview

In a distributed microservice deployment, this schema is split logically across 5 core domains with independent query boundaries:

```
+-----------------------------------------------------------------------------------+
|               API Gateway (Zoho Catalyst AppSail & Linux VPS)                     |
+-----------------------------------------------------------------------------------+
       |                        |                         |                  |
       v                        v                         v                  v
+--------------+       +-------------------+      +----------------+   +-------------------+
| Student &    |       | Course & Syllabus |      | Progress &     |   | Live Sessions     |
| Gamification |       | Catalog Service   |      | Assessment     |   | & WebRTC Service  |
| Service      |       | (/api/v1/lms/     |      | Service        |   | (/api/v1/calls/   |
| (/api/v1/    |       |  courses/*)       |      | (/api/v1/lms/  |   |  & /api/v1/lms/   |
|  gamification|       |                   |      |  progress/*)   |   |  live/*)          |
+--------------+       +-------------------+      +----------------+   +-------------------+
       \                        |                         /                  /
        \                       |                        /                  /
         v                      v                       v                  v
+-----------------------------------------------------------------------------------+
|              Centralized High-Throughput PostgreSQL Database Cluster             |
|                 (Connection Pooling via PgBouncer / Read Replicas)                |
+-----------------------------------------------------------------------------------+
```

---

## 2. Production PostgreSQL DDL Script

```sql
-- ============================================================================
-- EXTENSIONS & CUSTOM TYPES
-- ============================================================================
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- Enums for Type Safety & Performance
DO $$ BEGIN
    CREATE TYPE course_status AS ENUM ('draft', 'review', 'published', 'archived');
    CREATE TYPE difficulty_tier AS ENUM ('beginner', 'intermediate', 'advanced', 'mastery');
    CREATE TYPE lesson_media_type AS ENUM ('video', 'audio', 'article', 'interactive_quiz', 'live_stream');
    CREATE TYPE enrollment_state AS ENUM ('enrolled', 'in_progress', 'completed', 'suspended');
    CREATE TYPE live_session_state AS ENUM ('scheduled', 'live', 'concluded', 'cancelled');
    CREATE TYPE badge_tier_level AS ENUM ('bronze', 'silver', 'gold', 'celestial');
EXCEPTION
    WHEN duplicate_object THEN null;
END $$;

-- ============================================================================
-- 1. STUDENTS (Profile & Identity Management)
-- ============================================================================
CREATE TABLE IF NOT EXISTS lms_students (
    student_id VARCHAR(64) PRIMARY KEY, -- Maps to central Auth ID / ZAID
    org_id VARCHAR(64) NOT NULL,
    workspace_id VARCHAR(64) NOT NULL,
    full_name VARCHAR(128) NOT NULL,
    email VARCHAR(128) NOT NULL,
    phone VARCHAR(20),
    avatar_url VARCHAR(512),
    bio TEXT,
    timezone VARCHAR(64) DEFAULT 'Asia/Kolkata',
    preferred_language VARCHAR(32) DEFAULT 'hi', -- 'hi', 'en', 'sa'
    target_learning_goal VARCHAR(255),
    is_email_verified BOOLEAN DEFAULT false,
    is_active BOOLEAN DEFAULT true,
    custom_metadata JSONB DEFAULT '{}'::jsonb,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT uq_student_org_email UNIQUE (org_id, workspace_id, email)
);

-- Fast Index for Login/Tenant Token Resolution
CREATE INDEX IF NOT EXISTS idx_students_tenant_lookup 
    ON lms_students(org_id, workspace_id, is_active);

-- ============================================================================
-- 2. COURSES (Catalog & Content Structure)
-- ============================================================================
CREATE TABLE IF NOT EXISTS lms_courses (
    course_id VARCHAR(64) PRIMARY KEY,
    org_id VARCHAR(64) NOT NULL,
    workspace_id VARCHAR(64) NOT NULL,
    title VARCHAR(255) NOT NULL,
    slug VARCHAR(255) NOT NULL,
    subtitle VARCHAR(255),
    description TEXT,
    instructor_name VARCHAR(128) NOT NULL,
    instructor_title VARCHAR(128),
    category VARCHAR(64) NOT NULL DEFAULT 'Vedic Science', -- Astronomy, Sanskrit, Darshan, Mathematics
    difficulty difficulty_tier NOT NULL DEFAULT 'beginner',
    thumbnail_url VARCHAR(512),
    trailer_video_url VARCHAR(512),
    estimated_duration_hours NUMERIC(6, 2) DEFAULT 0.0,
    total_modules_count INT DEFAULT 0,
    total_lessons_count INT DEFAULT 0,
    enrolled_count INT DEFAULT 0,
    rating NUMERIC(3, 2) DEFAULT 5.00,
    status course_status DEFAULT 'draft',
    is_featured BOOLEAN DEFAULT false,
    tags JSONB DEFAULT '[]'::jsonb,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT uq_course_tenant_slug UNIQUE (org_id, workspace_id, slug)
);

-- Index for Student Course Discovery & Filters
CREATE INDEX IF NOT EXISTS idx_courses_catalog 
    ON lms_courses(org_id, workspace_id, status, category, difficulty);

-- ============================================================================
-- 3. MODULES & LESSONS (Curriculum Hierarchy)
-- ============================================================================
CREATE TABLE IF NOT EXISTS lms_modules (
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

CREATE INDEX IF NOT EXISTS idx_modules_course_sort 
    ON lms_modules(course_id, order_index ASC);

CREATE TABLE IF NOT EXISTS lms_lessons (
    lesson_id VARCHAR(64) PRIMARY KEY,
    module_id VARCHAR(64) NOT NULL REFERENCES lms_modules(module_id) ON DELETE CASCADE,
    course_id VARCHAR(64) NOT NULL REFERENCES lms_courses(course_id) ON DELETE CASCADE,
    org_id VARCHAR(64) NOT NULL,
    workspace_id VARCHAR(64) NOT NULL,
    title VARCHAR(255) NOT NULL,
    content_type lesson_media_type NOT NULL DEFAULT 'video',
    media_url VARCHAR(512),
    duration_seconds INT DEFAULT 0,
    summary TEXT,
    article_body_markdown TEXT,
    order_index INT NOT NULL DEFAULT 1,
    is_free_preview BOOLEAN DEFAULT false,
    is_mandatory BOOLEAN DEFAULT true,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_lessons_module_sort 
    ON lms_lessons(module_id, order_index ASC);
CREATE INDEX IF NOT EXISTS idx_lessons_course_id 
    ON lms_lessons(course_id);

-- ============================================================================
-- 4. ENROLLMENT & PROGRESS (Tracking Course & Lesson Completion)
-- ============================================================================
CREATE TABLE IF NOT EXISTS lms_enrollments (
    enrollment_id VARCHAR(64) PRIMARY KEY,
    student_id VARCHAR(64) NOT NULL REFERENCES lms_students(student_id) ON DELETE CASCADE,
    course_id VARCHAR(64) NOT NULL REFERENCES lms_courses(course_id) ON DELETE CASCADE,
    org_id VARCHAR(64) NOT NULL,
    workspace_id VARCHAR(64) NOT NULL,
    enrolled_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    completion_percentage NUMERIC(5, 2) DEFAULT 0.00,
    status enrollment_state DEFAULT 'enrolled',
    last_studied_lesson_id VARCHAR(64),
    completed_at TIMESTAMP WITH TIME ZONE,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT uq_enrollment_student_course UNIQUE (student_id, course_id)
);

CREATE INDEX IF NOT EXISTS idx_enrollment_student_status 
    ON lms_enrollments(student_id, status);

CREATE TABLE IF NOT EXISTS lms_lesson_progress (
    progress_id VARCHAR(64) PRIMARY KEY,
    enrollment_id VARCHAR(64) NOT NULL REFERENCES lms_enrollments(enrollment_id) ON DELETE CASCADE,
    student_id VARCHAR(64) NOT NULL REFERENCES lms_students(student_id) ON DELETE CASCADE,
    course_id VARCHAR(64) NOT NULL REFERENCES lms_courses(course_id) ON DELETE CASCADE,
    lesson_id VARCHAR(64) NOT NULL REFERENCES lms_lessons(lesson_id) ON DELETE CASCADE,
    org_id VARCHAR(64) NOT NULL,
    workspace_id VARCHAR(64) NOT NULL,
    playback_position_seconds INT DEFAULT 0,
    watched_seconds INT DEFAULT 0,
    is_completed BOOLEAN DEFAULT false,
    completed_at TIMESTAMP WITH TIME ZONE,
    last_accessed_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT uq_lesson_progress_student_lesson UNIQUE (student_id, lesson_id)
);

CREATE INDEX IF NOT EXISTS idx_progress_student_lookup 
    ON lms_lesson_progress(student_id, course_id, is_completed);

-- ============================================================================
-- 5. GAMIFICATION (XP, Tapasya Streaks, Levels & Badges)
-- ============================================================================
CREATE TABLE IF NOT EXISTS lms_gamification_profiles (
    student_id VARCHAR(64) PRIMARY KEY REFERENCES lms_students(student_id) ON DELETE CASCADE,
    org_id VARCHAR(64) NOT NULL,
    workspace_id VARCHAR(64) NOT NULL,
    gyan_points INT NOT NULL DEFAULT 0, -- Total XP
    current_streak_days INT NOT NULL DEFAULT 0,
    longest_streak_days INT NOT NULL DEFAULT 0,
    tier_level INT NOT NULL DEFAULT 1,
    tier_title VARCHAR(64) DEFAULT 'जिज्ञासु (Seeker)',
    last_activity_date DATE DEFAULT CURRENT_DATE,
    total_study_minutes INT DEFAULT 0,
    total_quizzes_passed INT DEFAULT 0,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- Ultra-fast Leaderboard Query Index
CREATE INDEX IF NOT EXISTS idx_gamification_leaderboard 
    ON lms_gamification_profiles(org_id, workspace_id, gyan_points DESC);

CREATE TABLE IF NOT EXISTS lms_xp_transactions (
    transaction_id VARCHAR(64) PRIMARY KEY,
    student_id VARCHAR(64) NOT NULL REFERENCES lms_students(student_id) ON DELETE CASCADE,
    org_id VARCHAR(64) NOT NULL,
    workspace_id VARCHAR(64) NOT NULL,
    points_delta INT NOT NULL, -- e.g. +30 for Lesson Complete, +100 for Quiz Ace
    reason_code VARCHAR(64) NOT NULL, -- 'LESSON_COMPLETE', 'QUIZ_ACE', 'DAILY_STREAK', 'DOUBT_HELP'
    reference_id VARCHAR(64),
    description VARCHAR(255),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_xp_student_audit 
    ON lms_xp_transactions(student_id, created_at DESC);

CREATE TABLE IF NOT EXISTS lms_badges (
    badge_id VARCHAR(64) PRIMARY KEY,
    badge_code VARCHAR(64) UNIQUE NOT NULL,
    badge_name VARCHAR(128) NOT NULL,
    description TEXT NOT NULL,
    icon_name VARCHAR(64) NOT NULL,
    tier badge_tier_level DEFAULT 'bronze',
    required_xp_threshold INT DEFAULT 0,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS lms_student_badges (
    award_id VARCHAR(64) PRIMARY KEY,
    student_id VARCHAR(64) NOT NULL REFERENCES lms_students(student_id) ON DELETE CASCADE,
    badge_id VARCHAR(64) NOT NULL REFERENCES lms_badges(badge_id) ON DELETE CASCADE,
    org_id VARCHAR(64) NOT NULL,
    workspace_id VARCHAR(64) NOT NULL,
    awarded_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT uq_student_awarded_badge UNIQUE (student_id, badge_id)
);

CREATE INDEX IF NOT EXISTS idx_student_badges_list 
    ON lms_student_badges(student_id);

-- ============================================================================
-- 6. LIVE SESSIONS & WEBRTC METADATA (Real-time Vedika Engine)
-- ============================================================================
CREATE TABLE IF NOT EXISTS lms_live_sessions (
    session_id VARCHAR(64) PRIMARY KEY,
    org_id VARCHAR(64) NOT NULL,
    workspace_id VARCHAR(64) NOT NULL,
    course_id VARCHAR(64) REFERENCES lms_courses(course_id) ON DELETE SET NULL,
    title VARCHAR(255) NOT NULL,
    topic_description TEXT,
    instructor_name VARCHAR(128) NOT NULL,
    scheduled_start TIMESTAMP WITH TIME ZONE NOT NULL,
    scheduled_end TIMESTAMP WITH TIME ZONE NOT NULL,
    actual_start TIMESTAMP WITH TIME ZONE,
    actual_end TIMESTAMP WITH TIME ZONE,
    status live_session_state DEFAULT 'scheduled',
    webrtc_room_id VARCHAR(128) NOT NULL, -- Unique WebRTC Room ID for AppSail / VPS WebRTC SFU
    stream_recording_url VARCHAR(512),
    max_attendees INT DEFAULT 500,
    current_attendees_count INT DEFAULT 0,
    peak_concurrent_attendees INT DEFAULT 0,
    is_interactive_chat_enabled BOOLEAN DEFAULT true,
    is_hand_raise_allowed BOOLEAN DEFAULT true,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_live_sessions_lookup 
    ON lms_live_sessions(org_id, workspace_id, status, scheduled_start ASC);

CREATE TABLE IF NOT EXISTS lms_live_attendees (
    attendance_id VARCHAR(64) PRIMARY KEY,
    session_id VARCHAR(64) NOT NULL REFERENCES lms_live_sessions(session_id) ON DELETE CASCADE,
    student_id VARCHAR(64) NOT NULL REFERENCES lms_students(student_id) ON DELETE CASCADE,
    org_id VARCHAR(64) NOT NULL,
    workspace_id VARCHAR(64) NOT NULL,
    joined_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    left_at TIMESTAMP WITH TIME ZONE,
    duration_seconds INT DEFAULT 0,
    is_hand_raised BOOLEAN DEFAULT false,
    hand_raised_at TIMESTAMP WITH TIME ZONE,
    CONSTRAINT uq_session_student_attendance UNIQUE (session_id, student_id)
);

CREATE INDEX IF NOT EXISTS idx_live_attendance_session 
    ON lms_live_attendees(session_id, is_hand_raised, joined_at);

-- Interactive Real-time Polls within Live Sessions
CREATE TABLE IF NOT EXISTS lms_live_polls (
    poll_id VARCHAR(64) PRIMARY KEY,
    session_id VARCHAR(64) NOT NULL REFERENCES lms_live_sessions(session_id) ON DELETE CASCADE,
    org_id VARCHAR(64) NOT NULL,
    workspace_id VARCHAR(64) NOT NULL,
    question TEXT NOT NULL,
    options JSONB NOT NULL, -- [{"id": 1, "text": "विकल्प क", "votes": 0}]
    correct_option_id INT,
    is_active BOOLEAN DEFAULT true,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS lms_live_poll_votes (
    vote_id VARCHAR(64) PRIMARY KEY,
    poll_id VARCHAR(64) NOT NULL REFERENCES lms_live_polls(poll_id) ON DELETE CASCADE,
    student_id VARCHAR(64) NOT NULL REFERENCES lms_students(student_id) ON DELETE CASCADE,
    selected_option_id INT NOT NULL,
    voted_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT uq_poll_student_vote UNIQUE (poll_id, student_id)
);
```

---

## 3. High-Performance Retrieval Query Patterns

Here are the optimized SQL queries used by the frontend:

### A. Student Dashboard Resume Card (Sub-5ms response)
```sql
SELECT 
    c.course_id,
    c.title AS course_title,
    e.completion_percentage,
    l.lesson_id,
    l.title AS next_lesson_title,
    l.duration_seconds
FROM lms_enrollments e
JOIN lms_courses c ON c.course_id = e.course_id
LEFT JOIN lms_lessons l ON l.lesson_id = e.last_studied_lesson_id
WHERE e.student_id = :studentId
  AND e.status IN ('enrolled', 'in_progress')
ORDER BY e.updated_at DESC
LIMIT 1;
```

### B. Gamification Leaderboard Retrieval (Uses Composite Index)
```sql
SELECT 
    s.student_id,
    s.full_name,
    s.avatar_url,
    g.gyan_points,
    g.current_streak_days,
    g.tier_title,
    RANK() OVER (ORDER BY g.gyan_points DESC) as leaderboard_rank
FROM lms_gamification_profiles g
JOIN lms_students s ON s.student_id = g.student_id
WHERE g.org_id = :orgId AND g.workspace_id = :workspaceId
ORDER BY g.gyan_points DESC
LIMIT 50;
```

### C. Live Vedika Session Active Poll Broadcast
```sql
SELECT 
    p.poll_id,
    p.question,
    p.options,
    COUNT(v.vote_id) as total_votes
FROM lms_live_polls p
LEFT JOIN lms_live_poll_votes v ON v.poll_id = p.poll_id
WHERE p.session_id = :sessionId AND p.is_active = true
GROUP BY p.poll_id;
```

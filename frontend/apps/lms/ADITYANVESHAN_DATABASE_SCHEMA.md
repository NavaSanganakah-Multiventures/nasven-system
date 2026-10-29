# ADITYANVESHAN SWADHYAYA VEDIKA (आदित्यान्वेषण स्वाध्याय वेदिका)
## Enterprise PostgreSQL / Zoho Catalyst Datastore Schema & Microservices Specification
**Organization:** NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED (NASVEN)  
**Repository Designation:** `nasven-backend` (LMS Microservice Engine)  
**Compliance:** DPDP Act (India Data Sovereignty), Zoho Catalyst India DC (.in), Multi-Tenant Isolated (`org_id`, `workspace_id`)

---

## 1. Architectural Highlights
- **Distributed Microservices Ready:** Decoupled modules for Course Management, Live Sessions (WebRTC), Assessment/Quizzes, Doubts/Forums, and Gamification Engine.
- **Strict Multi-Tenancy:** Every record has `org_id` and `workspace_id` composite partition keys with high-performance B-Tree indexes.
- **High Traffic & Scalability:** Connection pooling (PgBouncer/Catalyst AppSail pooling), composite lookup indexes, normalized entity states, and audit trails.
- **Zero Local SQLite:** Native PostgreSQL 15+ / Zoho Catalyst Datastore (ZCQL) compatible syntax.

---

## 2. Complete PostgreSQL DDL Script

```sql
-- ============================================================================
-- EXTENSIONS (For UUIDv4, Cryptographic Hashing, and Full-Text Search)
-- ============================================================================
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- ============================================================================
-- 1. STUDENT PROFILES & RBAC EXTENSION (छात्र प्रोफाइल)
-- ============================================================================
CREATE TABLE IF NOT EXISTS lms_student_profiles (
    student_id VARCHAR(64) PRIMARY KEY, -- Maps to global auth user_id / zaid
    org_id VARCHAR(64) NOT NULL,
    workspace_id VARCHAR(64) NOT NULL,
    full_name VARCHAR(128) NOT NULL,
    email VARCHAR(128) NOT NULL,
    phone VARCHAR(20),
    avatar_url VARCHAR(512),
    bio TEXT,
    timezone VARCHAR(64) DEFAULT 'Asia/Kolkata',
    preferred_language VARCHAR(32) DEFAULT 'hi', -- 'hi', 'en', 'sa'
    current_grade_level VARCHAR(64),
    target_exam_goal VARCHAR(128),
    is_active BOOLEAN DEFAULT true,
    metadata JSONB DEFAULT '{}'::jsonb,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_student_tenant ON lms_student_profiles(org_id, workspace_id, email);

-- ============================================================================
-- 2. COURSES MASTER (पाठ्यक्रम मास्टर)
-- ============================================================================
CREATE TABLE IF NOT EXISTS lms_courses (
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
    category VARCHAR(64) NOT NULL DEFAULT 'vedic_science', -- 'vedic_science', 'astronomy', 'sanskrit', 'mathematics', 'self_study'
    difficulty_level VARCHAR(32) NOT NULL DEFAULT 'all_levels', -- 'beginner', 'intermediate', 'advanced'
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

-- ============================================================================
-- 3. COURSE MODULES & CHAPTERS (पाठ्यक्रम खंड / अध्याय)
-- ============================================================================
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

-- ============================================================================
-- 4. COURSE LESSONS & MEDIA (पाठ्यक्रम पाठ्य सामग्री)
-- ============================================================================
CREATE TABLE IF NOT EXISTS lms_course_lessons (
    lesson_id VARCHAR(64) PRIMARY KEY,
    module_id VARCHAR(64) NOT NULL REFERENCES lms_course_modules(module_id) ON DELETE CASCADE,
    course_id VARCHAR(64) NOT NULL REFERENCES lms_courses(course_id) ON DELETE CASCADE,
    org_id VARCHAR(64) NOT NULL,
    workspace_id VARCHAR(64) NOT NULL,
    title VARCHAR(255) NOT NULL,
    content_type VARCHAR(32) NOT NULL, -- 'video', 'audio', 'article', 'interactive_quiz', 'live_stream'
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

-- ============================================================================
-- 5. COURSE ENROLLMENTS (विद्यार्थी नामांकन)
-- ============================================================================
CREATE TABLE IF NOT EXISTS lms_enrollments (
    enrollment_id VARCHAR(64) PRIMARY KEY,
    student_id VARCHAR(64) NOT NULL,
    course_id VARCHAR(64) NOT NULL REFERENCES lms_courses(course_id) ON DELETE CASCADE,
    org_id VARCHAR(64) NOT NULL,
    workspace_id VARCHAR(64) NOT NULL,
    enrolled_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    completion_percentage NUMERIC(5, 2) DEFAULT 0.00,
    status VARCHAR(32) DEFAULT 'active', -- 'active', 'completed', 'archived'
    last_studied_lesson_id VARCHAR(64),
    last_accessed_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    certificate_id VARCHAR(64),
    certificate_issued_at TIMESTAMP WITH TIME ZONE,
    CONSTRAINT uq_student_course_enrollment UNIQUE (student_id, course_id)
);

CREATE INDEX IF NOT EXISTS idx_enrollment_lookup ON lms_enrollments(org_id, workspace_id, student_id, status);

-- ============================================================================
-- 6. LESSON & MODULE PROGRESS TRACKING (प्रगति ट्रैकिंग)
-- ============================================================================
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

-- ============================================================================
-- 7. GAMIFICATION PROFILES (ज्ञान अंक / तपस्या स्ट्रीक / लेवल्स)
-- ============================================================================
CREATE TABLE IF NOT EXISTS lms_gamification_profiles (
    student_id VARCHAR(64) PRIMARY KEY,
    org_id VARCHAR(64) NOT NULL,
    workspace_id VARCHAR(64) NOT NULL,
    gyan_points INT DEFAULT 0, -- Total XP
    current_streak_days INT DEFAULT 0,
    longest_streak_days INT DEFAULT 0,
    tier_level INT DEFAULT 1,
    tier_title VARCHAR(64) DEFAULT 'जिज्ञासु (Seeker)', -- 'जिज्ञासु', 'साधक', 'अन्वेषक', 'आदित्य साधक', 'विद्वान'
    last_active_date DATE DEFAULT CURRENT_DATE,
    total_quizzes_solved INT DEFAULT 0,
    total_study_minutes INT DEFAULT 0,
    unlocked_badges_count INT DEFAULT 0,
    reputation_score INT DEFAULT 100,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_gamification_leaderboard ON lms_gamification_profiles(org_id, workspace_id, gyan_points DESC);

-- ============================================================================
-- 8. GAMIFICATION AUDIT LOGS (XP लेन-देन लॉग)
-- ============================================================================
CREATE TABLE IF NOT EXISTS lms_gamification_logs (
    log_id VARCHAR(64) PRIMARY KEY,
    student_id VARCHAR(64) NOT NULL,
    org_id VARCHAR(64) NOT NULL,
    workspace_id VARCHAR(64) NOT NULL,
    points_delta INT NOT NULL, -- e.g. +50 for quiz, +20 for daily streak
    reason_code VARCHAR(64) NOT NULL, -- 'LESSON_COMPLETE', 'QUIZ_ACE', 'DAILY_STREAK', 'DOUBT_HELPED'
    reference_id VARCHAR(64),
    description VARCHAR(255),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_gamification_student_logs ON lms_gamification_logs(student_id, created_at DESC);

-- ============================================================================
-- 9. BADGES & MILESTONES (उपलब्धियां एवं बैज)
-- ============================================================================
CREATE TABLE IF NOT EXISTS lms_student_badges (
    award_id VARCHAR(64) PRIMARY KEY,
    student_id VARCHAR(64) NOT NULL,
    org_id VARCHAR(64) NOT NULL,
    workspace_id VARCHAR(64) NOT NULL,
    badge_code VARCHAR(64) NOT NULL, -- 'PRATHAM_DIKSHA', 'SURYA_SADHAK', 'TAPASYA_7_DAYS', 'SHASTRA_PRAVEEN'
    badge_name VARCHAR(128) NOT NULL,
    badge_icon VARCHAR(128) NOT NULL,
    tier VARCHAR(32) DEFAULT 'bronze', -- 'bronze', 'silver', 'gold', 'celestial'
    awarded_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT uq_student_badge UNIQUE (student_id, badge_code)
);

CREATE INDEX IF NOT EXISTS idx_badges_student ON lms_student_badges(student_id);

-- ============================================================================
-- 10. LIVE VEDIKA SESSIONS (लाइव सत्र मेटाडेटा - WebRTC & AppSail/VPS Media Engine)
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
    status VARCHAR(32) DEFAULT 'scheduled', -- 'scheduled', 'live', 'concluded', 'cancelled'
    webrtc_room_id VARCHAR(128) NOT NULL,
    cloudflare_calls_session_id VARCHAR(128),
    stream_recording_url VARCHAR(512),
    max_capacity INT DEFAULT 500,
    peak_concurrent_attendees INT DEFAULT 0,
    is_interactive_doubt_allowed BOOLEAN DEFAULT true,
    is_chat_enabled BOOLEAN DEFAULT true,
    whiteboard_snapshot_url VARCHAR(512),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_live_sessions_schedule ON lms_live_sessions(org_id, workspace_id, scheduled_start, status);

-- ============================================================================
-- 11. LIVE SESSION ATTENDANCE (लाइव उपस्थिति)
-- ============================================================================
CREATE TABLE IF NOT EXISTS lms_live_attendees (
    attendance_id VARCHAR(64) PRIMARY KEY,
    session_id VARCHAR(64) NOT NULL REFERENCES lms_live_sessions(session_id) ON DELETE CASCADE,
    student_id VARCHAR(64) NOT NULL,
    org_id VARCHAR(64) NOT NULL,
    workspace_id VARCHAR(64) NOT NULL,
    joined_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    left_at TIMESTAMP WITH TIME ZONE,
    duration_minutes INT DEFAULT 0,
    is_hand_raised BOOLEAN DEFAULT false,
    hand_raised_at TIMESTAMP WITH TIME ZONE,
    attended_full_session BOOLEAN DEFAULT false,
    CONSTRAINT uq_live_session_attendance UNIQUE (session_id, student_id)
);

CREATE INDEX IF NOT EXISTS idx_live_attendance_session ON lms_live_attendees(session_id, student_id);

-- ============================================================================
-- 12. LIVE POLLS & AUDIENCE INTERACTION (लाइव पोलिंग)
-- ============================================================================
CREATE TABLE IF NOT EXISTS lms_live_polls (
    poll_id VARCHAR(64) PRIMARY KEY,
    session_id VARCHAR(64) NOT NULL REFERENCES lms_live_sessions(session_id) ON DELETE CASCADE,
    org_id VARCHAR(64) NOT NULL,
    workspace_id VARCHAR(64) NOT NULL,
    question_text TEXT NOT NULL,
    options JSONB NOT NULL, -- [{"id": 1, "text": "विकल्प क"}, {"id": 2, "text": "विकल्प ख"}]
    correct_option_id INT,
    status VARCHAR(32) DEFAULT 'active', -- 'draft', 'active', 'closed'
    time_limit_seconds INT DEFAULT 45,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS lms_live_poll_votes (
    vote_id VARCHAR(64) PRIMARY KEY,
    poll_id VARCHAR(64) NOT NULL REFERENCES lms_live_polls(poll_id) ON DELETE CASCADE,
    student_id VARCHAR(64) NOT NULL,
    selected_option_id INT NOT NULL,
    voted_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT uq_student_poll_vote UNIQUE (poll_id, student_id)
);

-- ============================================================================
-- 13. DOUBT SOLVING ENGINE (संशय समाधान फ़ोरम)
-- ============================================================================
CREATE TABLE IF NOT EXISTS lms_doubts (
    doubt_id VARCHAR(64) PRIMARY KEY,
    org_id VARCHAR(64) NOT NULL,
    workspace_id VARCHAR(64) NOT NULL,
    student_id VARCHAR(64) NOT NULL,
    course_id VARCHAR(64) REFERENCES lms_courses(course_id) ON DELETE SET NULL,
    lesson_id VARCHAR(64),
    title VARCHAR(255) NOT NULL,
    description TEXT NOT NULL,
    attachment_urls JSONB DEFAULT '[]'::jsonb,
    status VARCHAR(32) DEFAULT 'open', -- 'open', 'in_review', 'resolved', 'closed'
    is_resolved BOOLEAN DEFAULT false,
    upvotes INT DEFAULT 0,
    answers_count INT DEFAULT 0,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_doubts_tenant ON lms_doubts(org_id, workspace_id, status, created_at DESC);

CREATE TABLE IF NOT EXISTS lms_doubt_answers (
    answer_id VARCHAR(64) PRIMARY KEY,
    doubt_id VARCHAR(64) NOT NULL REFERENCES lms_doubts(doubt_id) ON DELETE CASCADE,
    author_id VARCHAR(64) NOT NULL,
    author_name VARCHAR(128) NOT NULL,
    author_role VARCHAR(32) DEFAULT 'mentor', -- 'acharya', 'mentor', 'peer_student', 'ai_guru'
    answer_text TEXT NOT NULL,
    is_accepted_solution BOOLEAN DEFAULT false,
    upvotes INT DEFAULT 0,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_answers_doubt ON lms_doubt_answers(doubt_id, created_at ASC);

-- ============================================================================
-- 14. QUIZZES & ASSESSMENTS (मूल्यांकन एवं परीक्षा)
-- ============================================================================
CREATE TABLE IF NOT EXISTS lms_quizzes (
    quiz_id VARCHAR(64) PRIMARY KEY,
    course_id VARCHAR(64) REFERENCES lms_courses(course_id) ON DELETE CASCADE,
    module_id VARCHAR(64),
    org_id VARCHAR(64) NOT NULL,
    workspace_id VARCHAR(64) NOT NULL,
    title VARCHAR(255) NOT NULL,
    instructions TEXT,
    duration_minutes INT DEFAULT 20,
    total_questions INT NOT NULL DEFAULT 10,
    passing_percentage NUMERIC(5, 2) DEFAULT 60.00,
    reward_xp INT DEFAULT 100,
    max_attempts INT DEFAULT 3,
    is_published BOOLEAN DEFAULT true,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS lms_quiz_questions (
    question_id VARCHAR(64) PRIMARY KEY,
    quiz_id VARCHAR(64) NOT NULL REFERENCES lms_quizzes(quiz_id) ON DELETE CASCADE,
    question_text TEXT NOT NULL,
    question_type VARCHAR(32) DEFAULT 'single_choice', -- 'single_choice', 'multi_choice', 'boolean'
    options JSONB NOT NULL, -- [{"id": "a", "text": "Option A"}, ...]
    correct_option_ids JSONB NOT NULL, -- ["a"]
    explanation TEXT,
    points INT DEFAULT 10,
    order_index INT NOT NULL DEFAULT 1
);

CREATE TABLE IF NOT EXISTS lms_quiz_attempts (
    attempt_id VARCHAR(64) PRIMARY KEY,
    quiz_id VARCHAR(64) NOT NULL REFERENCES lms_quizzes(quiz_id) ON DELETE CASCADE,
    student_id VARCHAR(64) NOT NULL,
    org_id VARCHAR(64) NOT NULL,
    workspace_id VARCHAR(64) NOT NULL,
    score_obtained NUMERIC(5, 2) NOT NULL,
    percentage NUMERIC(5, 2) NOT NULL,
    is_passed BOOLEAN NOT NULL,
    xp_awarded INT DEFAULT 0,
    submitted_answers JSONB NOT NULL,
    time_taken_seconds INT DEFAULT 0,
    attempted_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_quiz_attempts_student ON lms_quiz_attempts(student_id, quiz_id, attempted_at DESC);

-- ============================================================================
-- 15. STUDENT SELF-STUDY NOTES (स्वाध्याय नोट्स)
-- ============================================================================
CREATE TABLE IF NOT EXISTS lms_student_notes (
    note_id VARCHAR(64) PRIMARY KEY,
    student_id VARCHAR(64) NOT NULL,
    course_id VARCHAR(64) REFERENCES lms_courses(course_id) ON DELETE SET NULL,
    lesson_id VARCHAR(64),
    org_id VARCHAR(64) NOT NULL,
    workspace_id VARCHAR(64) NOT NULL,
    title VARCHAR(255) NOT NULL,
    content_markdown TEXT NOT NULL,
    tags JSONB DEFAULT '[]'::jsonb,
    is_pinned BOOLEAN DEFAULT false,
    color_label VARCHAR(32) DEFAULT 'amber',
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_notes_student ON lms_student_notes(student_id, course_id, is_pinned);

-- ============================================================================
-- 16. PERSONALIZED LEARNING PATHS & REPORTS (व्यक्तिगत शिक्षण पथ)
-- ============================================================================
CREATE TABLE IF NOT EXISTS lms_learning_paths (
    path_id VARCHAR(64) PRIMARY KEY,
    student_id VARCHAR(64) NOT NULL,
    org_id VARCHAR(64) NOT NULL,
    workspace_id VARCHAR(64) NOT NULL,
    target_goal VARCHAR(255) NOT NULL,
    recommended_courses JSONB NOT NULL, -- ["course_1", "course_2"]
    current_step_index INT DEFAULT 0,
    weekly_study_goal_hours NUMERIC(4, 1) DEFAULT 7.0,
    ai_feedback_summary TEXT,
    last_evaluated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT uq_student_active_path UNIQUE (student_id, target_goal)
);
```

---

## 3. Microservices API Endpoints Blueprint (For `nasven-backend`)

The backend microservice organizes all endpoints under `/api/v1/lms/*` and `/api/v1/calls/*`:

### A. Course & Content Endpoints
- `GET /api/v1/lms/courses`: Filter by category, difficulty, search keyword.
- `GET /api/v1/lms/courses/:id`: Complete course metadata with modules, lessons, and instructor info.
- `GET /api/v1/lms/courses/:id/curriculum`: Module-wise lesson tree.
- `POST /api/v1/lms/enrollments`: Enroll student into a course.

### B. Progress Tracking Endpoints
- `GET /api/v1/lms/progress/summary`: Overall student completion stats, study minutes, streak.
- `POST /api/v1/lms/progress/lesson`: Payload `{ lesson_id, watched_seconds, is_completed, last_position }`. Updates lesson status and recalculates course percentage.

### C. Gamification & Streaks Endpoints
- `GET /api/v1/lms/gamification/profile`: Current Gyan Points, streak count, level tier, and badge collection.
- `GET /api/v1/lms/gamification/leaderboard`: Batch or organization-wide leaderboard (ranked by XP).
- `POST /api/v1/lms/gamification/heartbeat`: Daily active ping to preserve and calculate unbroken streaks.

### D. Live Vedika Sessions (AppSail & VPS WebRTC)
- `GET /api/v1/lms/live/active`: Current ongoing and upcoming live sessions.
- `POST /api/v1/calls/sessions/:id/join`: Generates ephemeral WebRTC STUN/TURN ICE credentials and room connection token.
- `GET /api/v1/lms/live/:id/polls`: Active poll for real-time audience response.
- `POST /api/v1/lms/live/polls/:poll_id/vote`: Submit vote.

### E. Quizzes & Self-Study Notes
- `GET /api/v1/lms/quizzes/:id`: Quiz questions, duration, and rules.
- `POST /api/v1/lms/quizzes/:id/submit`: Evaluate answers, return instant scorecard, explanation, and award XP.
- `GET /api/v1/lms/notes`: Retrieve student's personal notes.
- `POST /api/v1/lms/notes`: Create/update notes with markdown support.

### F. Interactive Doubt Forum
- `GET /api/v1/lms/doubts`: Paginated list of student queries.
- `POST /api/v1/lms/doubts`: Ask a new doubt.
- `POST /api/v1/lms/doubts/:id/answers`: Post answer (mentors, acharyas, peer students).

---

## 4. Frontend Integration Contract
- **Headers:** All requests carry `Authorization: Bearer <jwt_session_token>` and `x-workspace-id: <workspace_id>`.
- **CORS:** Only approved production origins (`https://*.nasven.com`, `https://*.navasanganakah.com`) and dev origins are permitted.
- **WebSockets / SSE:** Real-time live session chat and poll updates connect to `wss://backend.nasven.com/api/v1/lms/live/:id/stream`.

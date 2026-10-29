-- ==============================================================================
-- Migration: 0005_lms_gamification_live_interactive.sql
-- Description: Gamification, Badges, Live Sessions, Polls, Doubts, Quizzes, Notes
-- ==============================================================================

-- 7. GAMIFICATION PROFILES
CREATE TABLE IF NOT EXISTS lms_gamification_profiles (
    student_id VARCHAR(64) PRIMARY KEY,
    org_id VARCHAR(64) NOT NULL,
    workspace_id VARCHAR(64) NOT NULL,
    gyan_points INT DEFAULT 0,
    current_streak_days INT DEFAULT 0,
    longest_streak_days INT DEFAULT 0,
    tier_level INT DEFAULT 1,
    tier_title VARCHAR(64) DEFAULT 'जिज्ञासु (Seeker)',
    last_active_date DATE DEFAULT CURRENT_DATE,
    total_quizzes_solved INT DEFAULT 0,
    total_study_minutes INT DEFAULT 0,
    unlocked_badges_count INT DEFAULT 0,
    reputation_score INT DEFAULT 100,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_gamification_leaderboard ON lms_gamification_profiles(org_id, workspace_id, gyan_points DESC);

-- 8. GAMIFICATION AUDIT LOGS
CREATE TABLE IF NOT EXISTS lms_gamification_logs (
    log_id VARCHAR(64) PRIMARY KEY,
    student_id VARCHAR(64) NOT NULL,
    org_id VARCHAR(64) NOT NULL,
    workspace_id VARCHAR(64) NOT NULL,
    points_delta INT NOT NULL,
    reason_code VARCHAR(64) NOT NULL,
    reference_id VARCHAR(64),
    description VARCHAR(255),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_gamification_student_logs ON lms_gamification_logs(student_id, created_at DESC);

-- 9. BADGES & MILESTONES
CREATE TABLE IF NOT EXISTS lms_student_badges (
    award_id VARCHAR(64) PRIMARY KEY,
    student_id VARCHAR(64) NOT NULL,
    org_id VARCHAR(64) NOT NULL,
    workspace_id VARCHAR(64) NOT NULL,
    badge_code VARCHAR(64) NOT NULL,
    badge_name VARCHAR(128) NOT NULL,
    badge_icon VARCHAR(128) NOT NULL,
    tier VARCHAR(32) DEFAULT 'bronze',
    awarded_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT uq_student_badge UNIQUE (student_id, badge_code)
);

CREATE INDEX IF NOT EXISTS idx_badges_student ON lms_student_badges(student_id);

-- 10. LIVE VEDIKA SESSIONS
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
    status VARCHAR(32) DEFAULT 'scheduled',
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

-- 11. LIVE SESSION ATTENDANCE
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

-- 12. LIVE POLLS & AUDIENCE INTERACTION
CREATE TABLE IF NOT EXISTS lms_live_polls (
    poll_id VARCHAR(64) PRIMARY KEY,
    session_id VARCHAR(64) NOT NULL REFERENCES lms_live_sessions(session_id) ON DELETE CASCADE,
    org_id VARCHAR(64) NOT NULL,
    workspace_id VARCHAR(64) NOT NULL,
    question_text TEXT NOT NULL,
    options JSONB NOT NULL,
    correct_option_id INT,
    status VARCHAR(32) DEFAULT 'active',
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

-- 13. DOUBT SOLVING ENGINE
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
    status VARCHAR(32) DEFAULT 'open',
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
    author_role VARCHAR(32) DEFAULT 'mentor',
    answer_text TEXT NOT NULL,
    is_accepted_solution BOOLEAN DEFAULT false,
    upvotes INT DEFAULT 0,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_answers_doubt ON lms_doubt_answers(doubt_id, created_at ASC);

-- 14. QUIZZES & ASSESSMENTS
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
    question_type VARCHAR(32) DEFAULT 'single_choice',
    options JSONB NOT NULL,
    correct_option_ids JSONB NOT NULL,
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

-- 15. STUDENT SELF-STUDY NOTES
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

-- 16. PERSONALIZED LEARNING PATHS & REPORTS
CREATE TABLE IF NOT EXISTS lms_learning_paths (
    path_id VARCHAR(64) PRIMARY KEY,
    student_id VARCHAR(64) NOT NULL,
    org_id VARCHAR(64) NOT NULL,
    workspace_id VARCHAR(64) NOT NULL,
    target_goal VARCHAR(255) NOT NULL,
    recommended_courses JSONB NOT NULL,
    current_step_index INT DEFAULT 0,
    weekly_study_goal_hours NUMERIC(4, 1) DEFAULT 7.0,
    ai_feedback_summary TEXT,
    last_evaluated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT uq_student_active_path UNIQUE (student_id, target_goal)
);

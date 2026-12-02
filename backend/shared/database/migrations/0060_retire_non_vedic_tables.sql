-- ==============================================================================
-- NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
-- Migration 0060: Retire non-Vedic module tables (Phase D4, Rule 04 §7)
--
-- Gate 1 (D1–D3): no active TS/Dart query or CI suite in auth, astrology,
--   vedic-os, yagya, subscriptions, payments, mobile or astrology_offline
--   references these tables. The two legacy nullable FK columns on retained
--   tables (astrology_appointments, mobile_sync_records) are removed below.
-- Gate 2: a timestamped pg_dump snapshot (Rule 11) and the target commit SHA
--   MUST be recorded on R2 before this migration runs against Neon/VPS.
-- Gate 3: historical migrations 0001–0059 are immutable; this is the only
--   drop migration and it is forward-only.
-- Gate 4: schema.sql, indexes.sql and verify-database-schema.ts ship in the
--   same PR as this file.
--
-- `event_outbox` is deliberately RETAINED: core/events/event.bus.ts still
-- writes it and event.dispatcher.ts drains it. `subscription_plans` and the
-- deactivated plan_lms_* rows are retained for organization_subscriptions FK
-- history (migration 0059). `ashram_seva_bookings` is a Vedic Yagya table.
-- ==============================================================================

-- 1. Drop the legacy CRM FK columns from retained tables first. CASCADE on
--    crm_contacts (below) removes constraints but never removes columns.
ALTER TABLE astrology_appointments DROP COLUMN IF EXISTS crm_contact_id;
ALTER TABLE mobile_sync_records DROP COLUMN IF EXISTS crm_contact_id;

-- 2. Safety guard: abort rather than silently CASCADE away a foreign key that
--    a retained table still holds against a retired table.
DO $$
DECLARE
    orphan RECORD;
    retired TEXT[] := ARRAY[
        'crm_contacts', 'crm_deals', 'crm_activities',
        'books_invoices', 'books_payments',
        'desk_tickets', 'desk_ticket_messages',
        'lms_student_profiles', 'lms_courses', 'lms_course_modules',
        'lms_course_lessons', 'lms_enrollments', 'lms_lesson_progress',
        'lms_gamification_profiles', 'lms_gamification_logs', 'lms_student_badges',
        'lms_live_sessions', 'lms_live_attendees', 'lms_live_polls', 'lms_live_poll_votes',
        'lms_doubts', 'lms_doubt_answers', 'lms_quizzes', 'lms_quiz_questions',
        'lms_quiz_attempts', 'lms_student_notes', 'lms_learning_paths',
        'lms_batches', 'lms_batch_students', 'lms_daily_attendance',
        'lms_timetable_slots', 'lms_exam_grades', 'lms_school_announcements',
        'lms_scholar_register', 'lms_transfer_certificates', 'lms_student_certificates',
        'marketplace_extensions', 'organization_extensions', 'extension_activity_logs',
        'portal_connections', 'portal_projects', 'portal_runs', 'portal_audit_log',
        'portal_milestones', 'portal_task_lists', 'portal_tasks', 'portal_issues',
        'portal_timelogs', 'portal_intake_responses', 'portal_requests',
        'portal_quotes', 'portal_payments',
        'org_ai_settings', 'agent_policies', 'policy_versions', 'policy_runs',
        'agent_actions', 'action_outcomes', 'approval_requests',
        'ai_chat_conversations', 'ai_chat_messages',
        'messaging_opt_outs', 'messaging_consents', 'message_dispatch_log',
        'social_conversations', 'social_messages', 'call_sessions',
        'marketing_forms', 'marketing_submissions'
    ];
BEGIN
    SELECT cl.relname AS table_name, co.conname AS constraint_name
      INTO orphan
      FROM pg_constraint co
      JOIN pg_class cl ON cl.oid = co.conrelid
      JOIN pg_namespace ns ON ns.oid = cl.relnamespace
      JOIN pg_class fr ON fr.oid = co.confrelid
     WHERE co.contype = 'f'
       AND ns.nspname = 'public'
       AND fr.relname = ANY(retired)
       AND NOT (cl.relname = ANY(retired))
     LIMIT 1;

    IF FOUND THEN
        RAISE EXCEPTION
            'D4 abort: retained table % still has FK % to a retired table',
            orphan.table_name, orphan.constraint_name;
    END IF;
END $$;

-- 3. CRM / Books / Desk (D3 modules).
DROP TABLE IF EXISTS crm_activities, crm_deals, crm_contacts,
    books_payments, books_invoices, desk_ticket_messages, desk_tickets CASCADE;

-- 4. LMS, School ERP and Scholar Register (D3 module).
DROP TABLE IF EXISTS lms_student_profiles, lms_courses, lms_course_modules,
    lms_course_lessons, lms_enrollments, lms_lesson_progress,
    lms_gamification_profiles, lms_gamification_logs, lms_student_badges,
    lms_live_sessions, lms_live_attendees, lms_live_polls, lms_live_poll_votes,
    lms_doubts, lms_doubt_answers, lms_quizzes, lms_quiz_questions,
    lms_quiz_attempts, lms_student_notes, lms_learning_paths,
    lms_batches, lms_batch_students, lms_daily_attendance, lms_timetable_slots,
    lms_exam_grades, lms_school_announcements, lms_scholar_register,
    lms_transfer_certificates, lms_student_certificates CASCADE;

-- 5. Marketplace & extension framework (D3 module).
DROP TABLE IF EXISTS extension_activity_logs, organization_extensions,
    marketplace_extensions CASCADE;

-- 6. Client Portal (D3 module).
DROP TABLE IF EXISTS portal_payments, portal_quotes, portal_requests,
    portal_intake_responses, portal_timelogs, portal_issues, portal_tasks,
    portal_task_lists, portal_milestones, portal_audit_log, portal_runs,
    portal_projects, portal_connections CASCADE;

-- 7. AI Staff, Copilot chat and outbound messaging (D3 module).
DROP TABLE IF EXISTS approval_requests, action_outcomes, agent_actions,
    policy_versions, policy_runs, agent_policies, org_ai_settings,
    ai_chat_messages, ai_chat_conversations, message_dispatch_log,
    messaging_consents, messaging_opt_outs CASCADE;

-- 8. Calls, Social and Marketing (D3 modules).
DROP TABLE IF EXISTS social_messages, social_conversations, call_sessions,
    marketing_submissions, marketing_forms CASCADE;

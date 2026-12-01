-- ==============================================================================
-- NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
-- High-Performance Composite B-Tree Indexes for Strict Multi-Tenancy at Scale
-- Optimizes queries filtering by org_id and sorting by created_at/status
-- ==============================================================================

-- Organizations & Workspaces Indexes
CREATE INDEX IF NOT EXISTS idx_orgs_slug ON organizations (slug);
CREATE INDEX IF NOT EXISTS idx_workspaces_org_slug ON workspaces (org_id, slug);

-- Users & Membership Indexes
CREATE INDEX IF NOT EXISTS idx_users_email ON users (email);
CREATE INDEX IF NOT EXISTS idx_org_members_lookup ON organization_members (org_id, user_id);
CREATE INDEX IF NOT EXISTS idx_org_members_user ON organization_members (user_id);
CREATE INDEX IF NOT EXISTS idx_sessions_user_token ON user_sessions (user_id, refresh_token_hash);
CREATE INDEX IF NOT EXISTS idx_sessions_expiry ON user_sessions (expires_at);
CREATE INDEX IF NOT EXISTS idx_sessions_user_last_active ON user_sessions (user_id, last_active_at DESC);
CREATE INDEX IF NOT EXISTS idx_sessions_last_active ON user_sessions (last_active_at DESC);
CREATE INDEX IF NOT EXISTS idx_otps_identifier ON user_otps (identifier, purpose);

-- Media Files Indexes
CREATE INDEX IF NOT EXISTS idx_media_org_created ON media_files (org_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_media_uploaded_by ON media_files (uploaded_by);

-- System Jobs (Async Heavy Compute) Indexes
CREATE INDEX IF NOT EXISTS idx_jobs_org_created ON system_jobs (org_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_jobs_status_type ON system_jobs (status, job_type);

-- CRM Module Indexes
CREATE INDEX IF NOT EXISTS idx_crm_org_created ON crm_contacts (org_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_crm_org_status ON crm_contacts (org_id, lead_status);
CREATE INDEX IF NOT EXISTS idx_crm_email ON crm_contacts (org_id, email);
CREATE INDEX IF NOT EXISTS idx_crm_deals_org_created ON crm_deals (org_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_crm_deals_org_stage ON crm_deals (org_id, pipeline_stage);
CREATE INDEX IF NOT EXISTS idx_crm_deals_contact ON crm_deals (org_id, contact_id);

-- LMS Module Indexes
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'lms_courses' AND column_name = 'code') THEN
        CREATE INDEX IF NOT EXISTS idx_lms_code ON lms_courses (org_id, code);
    ELSIF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'lms_courses' AND column_name = 'slug') THEN
        CREATE INDEX IF NOT EXISTS idx_lms_slug ON lms_courses (org_id, slug);
    END IF;
END $$;

-- Books / Accounting Indexes
CREATE INDEX IF NOT EXISTS idx_books_org_created ON books_invoices (org_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_books_org_status ON books_invoices (org_id, status);
CREATE INDEX IF NOT EXISTS idx_books_deleted ON books_invoices (org_id, is_deleted);
CREATE INDEX IF NOT EXISTS idx_books_invoices_contact ON books_invoices (org_id, contact_id);

-- Desk / Support Module Indexes
CREATE INDEX IF NOT EXISTS idx_desk_org_created ON desk_tickets (org_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_desk_org_status ON desk_tickets (org_id, status);
CREATE INDEX IF NOT EXISTS idx_desk_assigned ON desk_tickets (org_id, assigned_to);
CREATE INDEX IF NOT EXISTS idx_desk_messages_ticket ON desk_ticket_messages (org_id, ticket_id, created_at ASC);


-- LMS Marketplace & School Management ERP Indexes
CREATE INDEX IF NOT EXISTS idx_courses_marketplace ON lms_courses (visibility, is_published, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_batches_org_active ON lms_batches (org_id, is_active, academic_year);
CREATE INDEX IF NOT EXISTS idx_batch_students_student ON lms_batch_students (student_id, org_id);
CREATE INDEX IF NOT EXISTS idx_batch_students_roll ON lms_batch_students (org_id, roll_number);
CREATE INDEX IF NOT EXISTS idx_daily_attendance_batch_date ON lms_daily_attendance (batch_id, attendance_date);
CREATE INDEX IF NOT EXISTS idx_daily_attendance_student ON lms_daily_attendance (student_id, attendance_date DESC);
CREATE INDEX IF NOT EXISTS idx_timetable_batch_day ON lms_timetable_slots (batch_id, day_of_week, period_number);
CREATE INDEX IF NOT EXISTS idx_exam_grades_student ON lms_exam_grades (student_id, exam_name);
CREATE INDEX IF NOT EXISTS idx_exam_grades_batch ON lms_exam_grades (batch_id, exam_name);
CREATE INDEX IF NOT EXISTS idx_announcements_org_date ON lms_school_announcements (org_id, published_at DESC);

-- School Scholar Register & Transfer Certificate (TC) Indexes
CREATE INDEX IF NOT EXISTS idx_scholar_org_number ON lms_scholar_register (org_id, scholar_number);
CREATE INDEX IF NOT EXISTS idx_scholar_org_status ON lms_scholar_register (org_id, status, current_class);
CREATE INDEX IF NOT EXISTS idx_tc_org_number ON lms_transfer_certificates (org_id, tc_number);
CREATE INDEX IF NOT EXISTS idx_tc_scholar ON lms_transfer_certificates (scholar_id);
CREATE INDEX IF NOT EXISTS idx_tc_verification ON lms_transfer_certificates (verification_hash);
CREATE INDEX IF NOT EXISTS idx_cert_org_type ON lms_student_certificates (org_id, certificate_type, issue_date DESC);

-- Marketplace & Integration Framework Indexes
CREATE INDEX IF NOT EXISTS idx_marketplace_extensions_slug ON marketplace_extensions (slug);
CREATE INDEX IF NOT EXISTS idx_marketplace_extensions_cat ON marketplace_extensions (category, is_active);
CREATE INDEX IF NOT EXISTS idx_org_extensions_org ON organization_extensions (org_id, is_enabled);
CREATE INDEX IF NOT EXISTS idx_org_extensions_ext ON organization_extensions (extension_id);
CREATE INDEX IF NOT EXISTS idx_extension_logs_org ON extension_activity_logs (org_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_extension_logs_channel ON extension_activity_logs (channel, status);
CREATE INDEX IF NOT EXISTS idx_extension_logs_ref ON extension_activity_logs (external_reference_id);

-- AI Copilot / mesh indexes are created by migration 0039 (single source of truth).

-- Astrology Consultancy & Appointment Indexes (migration 0053)
CREATE INDEX IF NOT EXISTS idx_astro_consult_services_org ON astrology_consultation_services (org_id, is_active, sort_order);
CREATE INDEX IF NOT EXISTS idx_astro_appointments_org_created ON astrology_appointments (org_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_astro_appointments_user ON astrology_appointments (org_id, user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_astro_appointments_slot ON astrology_appointments (org_id, preferred_date, preferred_slot, status);

-- Core Billing Invoices (migration 0058)
CREATE INDEX IF NOT EXISTS idx_billing_invoices_org_created ON billing_invoices (org_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_billing_invoices_org_status ON billing_invoices (org_id, status, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_billing_invoices_source ON billing_invoices (org_id, source_module, source_ref_id);

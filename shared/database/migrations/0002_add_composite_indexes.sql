-- ==============================================================================
-- Migration: 0002_add_composite_indexes.sql
-- Description: Composite B-Tree indexes for linear multi-tenant scale (org_id, created_at)
-- ==============================================================================

CREATE INDEX IF NOT EXISTS idx_orgs_slug ON organizations (slug);
CREATE INDEX IF NOT EXISTS idx_workspaces_org_slug ON workspaces (org_id, slug);

CREATE INDEX IF NOT EXISTS idx_users_email ON users (email);
CREATE INDEX IF NOT EXISTS idx_org_members_lookup ON organization_members (org_id, user_id);
CREATE INDEX IF NOT EXISTS idx_org_members_user ON organization_members (user_id);
CREATE INDEX IF NOT EXISTS idx_sessions_user_token ON user_sessions (user_id, refresh_token_hash);
CREATE INDEX IF NOT EXISTS idx_sessions_expiry ON user_sessions (expires_at);
CREATE INDEX IF NOT EXISTS idx_otps_identifier ON user_otps (identifier, purpose);

CREATE INDEX IF NOT EXISTS idx_media_org_created ON media_files (org_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_media_uploaded_by ON media_files (uploaded_by);

CREATE INDEX IF NOT EXISTS idx_jobs_org_created ON system_jobs (org_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_jobs_status_type ON system_jobs (status, job_type);

CREATE INDEX IF NOT EXISTS idx_crm_org_created ON crm_contacts (org_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_crm_org_status ON crm_contacts (org_id, lead_status);
CREATE INDEX IF NOT EXISTS idx_crm_email ON crm_contacts (org_id, email);

DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'lms_courses' AND column_name = 'code') THEN
        CREATE INDEX IF NOT EXISTS idx_lms_code ON lms_courses (org_id, code);
    ELSIF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'lms_courses' AND column_name = 'slug') THEN
        CREATE INDEX IF NOT EXISTS idx_lms_slug ON lms_courses (org_id, slug);
    END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_books_org_created ON books_invoices (org_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_books_org_status ON books_invoices (org_id, status);
CREATE INDEX IF NOT EXISTS idx_books_deleted ON books_invoices (org_id, is_deleted);

CREATE INDEX IF NOT EXISTS idx_desk_org_created ON desk_tickets (org_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_desk_org_status ON desk_tickets (org_id, status);
CREATE INDEX IF NOT EXISTS idx_desk_assigned ON desk_tickets (org_id, assigned_to);

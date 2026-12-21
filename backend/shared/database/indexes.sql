-- ==============================================================================
-- NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
-- High-Performance Composite B-Tree Indexes for Strict Multi-Tenancy at Scale
-- Optimizes queries filtering by org_id and sorting by created_at/status
-- Phase D4: indexes for retired non-Vedic tables were removed with migration 0060.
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
CREATE INDEX IF NOT EXISTS idx_login_attempts_last_attempt ON login_attempts (last_attempt_at);

-- Media Files Indexes
CREATE INDEX IF NOT EXISTS idx_media_org_created ON media_files (org_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_media_uploaded_by ON media_files (uploaded_by);

-- System Jobs (Async Heavy Compute) Indexes
CREATE INDEX IF NOT EXISTS idx_jobs_org_created ON system_jobs (org_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_jobs_status_type ON system_jobs (status, job_type);

-- Retained Core & Vedic indexes created by migrations (single source of truth):
-- organization API keys/webhooks, Vastu zones, Triguna profiles, Muhurta logs,
-- security audit, event outbox and Yagya Sankalps.

-- Astrology Consultancy & Appointment Indexes (migration 0053)
CREATE INDEX IF NOT EXISTS idx_astro_consult_services_org ON astrology_consultation_services (org_id, is_active, sort_order);
CREATE INDEX IF NOT EXISTS idx_astro_appointments_org_created ON astrology_appointments (org_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_astro_appointments_user ON astrology_appointments (org_id, user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_astro_appointments_slot ON astrology_appointments (org_id, preferred_date, preferred_slot, status);

-- Core Billing Invoices (migration 0058)
CREATE INDEX IF NOT EXISTS idx_billing_invoices_org_created ON billing_invoices (org_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_billing_invoices_org_status ON billing_invoices (org_id, status, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_billing_invoices_source ON billing_invoices (org_id, source_module, source_ref_id);

-- Sovereign Offline Mobile Delta Sync (migration 0054)
CREATE INDEX IF NOT EXISTS idx_mobile_sync_org_updated ON mobile_sync_records (org_id, updated_at DESC);
CREATE INDEX IF NOT EXISTS idx_mobile_sync_org_created ON mobile_sync_records (org_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_sync_audit_org_created ON sync_audit_logs (org_id, created_at DESC);

-- Zoho Payments Sessions & Webhooks (migration 0067)
CREATE INDEX IF NOT EXISTS idx_zoho_sessions_org_status ON zoho_payment_sessions (org_id, status, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_zoho_sessions_user ON zoho_payment_sessions (user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_zoho_webhook_events_type ON zoho_webhook_events (event_type, received_at DESC);

-- Cowork query indexes after migration replay.
CREATE INDEX IF NOT EXISTS idx_cowork_agents_user
    ON cowork_agents (user_id, created_at);
CREATE INDEX IF NOT EXISTS idx_cowork_ai_providers_user
    ON cowork_ai_providers (user_id, is_default DESC);
CREATE INDEX IF NOT EXISTS idx_cowork_approvals_user_status
    ON cowork_approvals (user_id, status, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_cowork_connections_user
    ON cowork_connections (user_id, provider);
CREATE INDEX IF NOT EXISTS idx_cowork_conversations_user
    ON cowork_conversations (user_id, updated_at DESC);
CREATE INDEX IF NOT EXISTS idx_cowork_custom_api_user
    ON cowork_custom_apis (user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_cowork_kb_docs_kb
    ON cowork_kb_documents (kb_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_cowork_kb_user
    ON cowork_knowledge_bases (user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_cowork_mcp_user
    ON cowork_mcp_servers (user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_cowork_oauth_states_expiry
    ON cowork_oauth_states (expires_at);
CREATE INDEX IF NOT EXISTS idx_cowork_schedules_user
    ON cowork_schedules (user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_cowork_skills_system
    ON cowork_skills (source) WHERE (user_id IS NULL);
CREATE INDEX IF NOT EXISTS idx_cowork_skills_user
    ON cowork_skills (user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_cowork_usage_graph_time
    ON cowork_usage_events (graph_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_cowork_usage_type_time
    ON cowork_usage_events (event_type, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_cowork_usage_user_time
    ON cowork_usage_events (user_id, created_at DESC);
CREATE UNIQUE INDEX IF NOT EXISTS uq_cowork_agents_system_name
    ON cowork_agents (user_id, name) WHERE ((source)::text = 'system'::text);
CREATE UNIQUE INDEX IF NOT EXISTS uq_cowork_ai_providers_one_default
    ON cowork_ai_providers (user_id) WHERE (is_default = true);

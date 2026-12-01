-- ==============================================================================
-- NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
-- Corporate Identity Number: U62011MP2026OPC087708
-- Single Central Unified Multi-Tenant PostgreSQL Database Schema
-- Scalable for millions of organizations and crores of users.
-- ==============================================================================

CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- Master Organizations Table
CREATE TABLE IF NOT EXISTS organizations (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name VARCHAR(255) NOT NULL,
    slug VARCHAR(120) NOT NULL UNIQUE,
    org_type VARCHAR(50) NOT NULL DEFAULT 'BUSINESS', -- 'GURUKUL', 'SCHOOL', 'COLLEGE', 'BUSINESS', 'ENTERPRISE'
    terminology_config JSONB NOT NULL DEFAULT '{}'::jsonb, -- Dynamic UI term mapping (e.g. Shakha vs Department)
    module_settings JSONB NOT NULL DEFAULT '{}'::jsonb,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- Master Workspaces Table
CREATE TABLE IF NOT EXISTS workspaces (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    org_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    name VARCHAR(150) NOT NULL,
    slug VARCHAR(100) NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT uq_org_workspace_slug UNIQUE (org_id, slug)
);

-- Master Users Table
CREATE TABLE IF NOT EXISTS users (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    email VARCHAR(255) NOT NULL UNIQUE,
    phone VARCHAR(30) UNIQUE,
    password_hash VARCHAR(255) NOT NULL,
    full_name VARCHAR(150) NOT NULL,
    is_superadmin BOOLEAN NOT NULL DEFAULT FALSE,
    is_verified BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- User-Organization Memberships with Granular RBAC
CREATE TABLE IF NOT EXISTS organization_members (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    org_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    role VARCHAR(50) NOT NULL DEFAULT 'MEMBER', -- 'OWNER', 'ADMIN', 'MANAGER', 'STAFF', 'STUDENT', 'CUSTOMER'
    permissions JSONB NOT NULL DEFAULT '[]'::jsonb, -- Array of string permissions: ["crm:read", "lms:write"]
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    joined_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT uq_org_user UNIQUE (org_id, user_id)
);

-- In-House User Sessions (Long-Lived Refresh Tokens)
CREATE TABLE IF NOT EXISTS user_sessions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    refresh_token_hash VARCHAR(128) NOT NULL UNIQUE,
    ip_address VARCHAR(45),
    user_agent TEXT,
    expires_at TIMESTAMPTZ NOT NULL,
    last_active_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- In-House One-Time Passwords (OTPs)
CREATE TABLE IF NOT EXISTS user_otps (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    identifier VARCHAR(255) NOT NULL, -- Email or phone
    otp_hash VARCHAR(128) NOT NULL,
    purpose VARCHAR(50) NOT NULL, -- 'SIGNUP', 'LOGIN', 'PASSWORD_RESET'
    expires_at TIMESTAMPTZ NOT NULL,
    is_used BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- Media Files Table (Strictly metadata only - No blobs in DB)
CREATE TABLE IF NOT EXISTS media_files (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    org_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    uploaded_by UUID NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
    file_name VARCHAR(255) NOT NULL,
    file_size BIGINT NOT NULL,
    mime_type VARCHAR(100) NOT NULL,
    storage_driver VARCHAR(50) NOT NULL, -- 'catalyst_filestore' or 'local_disk'
    storage_key VARCHAR(500) NOT NULL, -- Relative path or Catalyst file ID
    is_public BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- Asynchronous System Jobs (Node.js <-> Python Heavy Worker)
CREATE TABLE IF NOT EXISTS system_jobs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    org_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    job_type VARCHAR(80) NOT NULL, -- 'PDF_INVOICE', 'OCR_EXTRACT', 'BULK_IMPORT', 'AI_REPORT'
    status VARCHAR(30) NOT NULL DEFAULT 'PENDING', -- 'PENDING', 'PROCESSING', 'COMPLETED', 'FAILED'
    payload JSONB NOT NULL DEFAULT '{}'::jsonb,
    result JSONB NOT NULL DEFAULT '{}'::jsonb,
    output_file_id UUID REFERENCES media_files(id) ON DELETE SET NULL,
    error_message TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- CRM Contacts & Leads
CREATE TABLE IF NOT EXISTS crm_contacts (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    org_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    first_name VARCHAR(100) NOT NULL,
    last_name VARCHAR(100),
    email VARCHAR(255),
    phone VARCHAR(30),
    lead_status VARCHAR(50) NOT NULL DEFAULT 'NEW', -- 'NEW', 'CONTACTED', 'QUALIFIED', 'LOST'
    assigned_to UUID REFERENCES users(id) ON DELETE SET NULL,
    lead_source VARCHAR(100) NOT NULL DEFAULT 'DIRECT',
    custom_fields JSONB NOT NULL DEFAULT '{}'::jsonb,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- LMS / ERP Courses & Gurukul Shakhas
CREATE TABLE IF NOT EXISTS lms_courses (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    org_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    title VARCHAR(200) NOT NULL,
    code VARCHAR(50),
    description TEXT,
    custom_fields JSONB NOT NULL DEFAULT '{}'::jsonb,
    is_published BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- Books / Financial Invoices (Soft Delete Enforced)
CREATE TABLE IF NOT EXISTS books_invoices (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    org_id UUID NOT NULL REFERENCES organizations(id) ON DELETE RESTRICT,
    contact_id UUID REFERENCES crm_contacts(id) ON DELETE SET NULL,
    invoice_number VARCHAR(80) NOT NULL,
    customer_name VARCHAR(150) NOT NULL,
    total_amount NUMERIC(14, 2) NOT NULL DEFAULT 0.00,
    tax_amount NUMERIC(14, 2) NOT NULL DEFAULT 0.00,
    paid_amount NUMERIC(14, 2) NOT NULL DEFAULT 0.00,
    status VARCHAR(30) NOT NULL DEFAULT 'DRAFT', -- 'DRAFT', 'ISSUED', 'PARTIALLY_PAID', 'PAID', 'CANCELLED'
    line_items JSONB NOT NULL DEFAULT '[]'::jsonb,
    is_deleted BOOLEAN NOT NULL DEFAULT FALSE,
    deleted_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT uq_org_invoice_no UNIQUE (org_id, invoice_number)
);

-- Books / Invoice Payment Receipts
CREATE TABLE IF NOT EXISTS books_payments (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    org_id UUID NOT NULL REFERENCES organizations(id) ON DELETE RESTRICT,
    invoice_id UUID NOT NULL REFERENCES books_invoices(id) ON DELETE RESTRICT,
    payment_number VARCHAR(80) NOT NULL,
    amount NUMERIC(14, 2) NOT NULL DEFAULT 0.00,
    payment_date DATE NOT NULL DEFAULT CURRENT_DATE,
    payment_method VARCHAR(50) NOT NULL DEFAULT 'BANK_TRANSFER',
    reference_number VARCHAR(100),
    notes TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT uq_org_payment_no UNIQUE (org_id, payment_number)
);

-- Desk / Support Tickets
CREATE TABLE IF NOT EXISTS desk_tickets (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    org_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    creator_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    contact_id UUID REFERENCES crm_contacts(id) ON DELETE SET NULL,
    assigned_to UUID REFERENCES users(id) ON DELETE SET NULL,
    subject VARCHAR(255) NOT NULL,
    description TEXT,
    priority VARCHAR(20) NOT NULL DEFAULT 'MEDIUM', -- 'LOW', 'MEDIUM', 'HIGH', 'URGENT'
    status VARCHAR(30) NOT NULL DEFAULT 'OPEN', -- 'OPEN', 'IN_PROGRESS', 'RESOLVED', 'CLOSED'
    sla_due_at TIMESTAMPTZ,
    is_escalated BOOLEAN NOT NULL DEFAULT FALSE,
    resolved_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- Desk Ticket Messages & Audit
CREATE TABLE IF NOT EXISTS desk_ticket_messages (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    org_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    ticket_id UUID NOT NULL REFERENCES desk_tickets(id) ON DELETE CASCADE,
    sender_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    message TEXT NOT NULL,
    is_internal BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- CRM Deals & Pipelines
CREATE TABLE IF NOT EXISTS crm_deals (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    org_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    title VARCHAR(200) NOT NULL,
    contact_id UUID REFERENCES crm_contacts(id) ON DELETE SET NULL,
    pipeline_stage VARCHAR(50) NOT NULL DEFAULT 'QUALIFICATION',
    amount NUMERIC(15, 2) NOT NULL DEFAULT 0.00,
    currency VARCHAR(10) NOT NULL DEFAULT 'INR',
    probability INT NOT NULL DEFAULT 20,
    expected_close_date DATE,
    notes TEXT,
    custom_fields JSONB NOT NULL DEFAULT '{}'::jsonb,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- CRM Activities & Interaction Timeline (Migration 0041)
CREATE TABLE IF NOT EXISTS crm_activities (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    org_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    contact_id UUID REFERENCES crm_contacts(id) ON DELETE CASCADE,
    deal_id UUID REFERENCES crm_deals(id) ON DELETE SET NULL,
    user_id UUID REFERENCES users(id) ON DELETE SET NULL,
    activity_type VARCHAR(50) NOT NULL,
    title VARCHAR(255) NOT NULL,
    description TEXT,
    metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_crm_activities_org_contact
    ON crm_activities (org_id, contact_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_crm_activities_org_deal
    ON crm_activities (org_id, deal_id, created_at DESC);

-- Custom Integrations: Organization Scoped API Keys
CREATE TABLE IF NOT EXISTS organization_api_keys (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    org_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    name VARCHAR(100) NOT NULL,
    key_prefix VARCHAR(20) NOT NULL,
    key_hash VARCHAR(64) NOT NULL UNIQUE,
    scopes JSONB NOT NULL DEFAULT '["crm:read", "crm:write", "books:read"]'::jsonb,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    last_used_at TIMESTAMPTZ,
    expires_at TIMESTAMPTZ,
    created_by UUID REFERENCES users(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- Custom Integrations: Organization Outbound & Inbound Webhooks
CREATE TABLE IF NOT EXISTS organization_webhooks (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    org_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    name VARCHAR(100) NOT NULL,
    url TEXT NOT NULL,
    secret VARCHAR(64) NOT NULL,
    events JSONB NOT NULL DEFAULT '["invoice.created", "invoice.paid", "contact.created", "deal.won"]'::jsonb,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    incoming_token VARCHAR(64) UNIQUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- Custom Integrations: Webhook Delivery Audit Logs
CREATE TABLE IF NOT EXISTS organization_webhook_logs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    org_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    webhook_id UUID REFERENCES organization_webhooks(id) ON DELETE CASCADE,
    event VARCHAR(60) NOT NULL,
    payload JSONB NOT NULL,
    response_status INTEGER,
    response_body TEXT,
    duration_ms INTEGER,
    is_success BOOLEAN NOT NULL DEFAULT FALSE,
    attempt SMALLINT NOT NULL DEFAULT 1,
    max_attempts SMALLINT NOT NULL DEFAULT 3,
    delivery_id UUID,
    next_retry_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- Vedic Enterprise OS: Spatial Vastu Zones & Workplace Element Relational Mapping
CREATE TABLE IF NOT EXISTS organization_vastu_zones (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    org_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    name VARCHAR(100) NOT NULL,
    direction VARCHAR(30) NOT NULL,
    element VARCHAR(20) NOT NULL,
    primary_activity VARCHAR(100) NOT NULL,
    occupants_count INTEGER NOT NULL DEFAULT 0,
    energy_score INTEGER NOT NULL DEFAULT 100,
    remediation_notes TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- Vedic Enterprise OS: Samkhya Tri-Guna Psychometric Profiling Engine
CREATE TABLE IF NOT EXISTS user_triguna_profiles (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    org_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    sattva_score NUMERIC(5,2) NOT NULL DEFAULT 33.33,
    rajas_score NUMERIC(5,2) NOT NULL DEFAULT 33.33,
    tamas_score NUMERIC(5,2) NOT NULL DEFAULT 33.34,
    dominant_guna VARCHAR(20) NOT NULL DEFAULT 'SATTVA',
    responsiveness_velocity_ms INTEGER DEFAULT 0,
    audit_accuracy_rate NUMERIC(5,2) DEFAULT 100.00,
    task_completion_rate NUMERIC(5,2) DEFAULT 100.00,
    sample_count INTEGER NOT NULL DEFAULT 1,
    last_evaluated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT uq_user_triguna_org UNIQUE (org_id, user_id)
);

-- Vedic Enterprise OS: Kaal-Jnana & Enterprise Muhurta Audit Logs
CREATE TABLE IF NOT EXISTS enterprise_muhurta_logs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    org_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    action_type VARCHAR(50) NOT NULL,
    reference_id VARCHAR(100),
    choghadiya VARCHAR(30) NOT NULL,
    tithi VARCHAR(40),
    nakshatra VARCHAR(40),
    hora_lord VARCHAR(30) NOT NULL,
    is_auspicious BOOLEAN NOT NULL DEFAULT TRUE,
    calculated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- Centralized Security Audit Trail & Threat Monitoring Engine
CREATE TABLE IF NOT EXISTS security_audit_logs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    org_id UUID REFERENCES organizations(id) ON DELETE SET NULL,
    user_id UUID REFERENCES users(id) ON DELETE SET NULL,
    email VARCHAR(255) NOT NULL,
    event_type VARCHAR(64) NOT NULL,
    severity VARCHAR(20) NOT NULL DEFAULT 'INFO',
    ip_address VARCHAR(128),
    user_agent TEXT,
    device_summary VARCHAR(128),
    metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- Master Marketplace Extensions Directory
CREATE TABLE IF NOT EXISTS marketplace_extensions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    slug VARCHAR(64) NOT NULL UNIQUE,
    name VARCHAR(128) NOT NULL,
    category VARCHAR(64) NOT NULL,
    provider VARCHAR(64) NOT NULL,
    description TEXT,
    icon_url VARCHAR(255),
    required_fields JSONB NOT NULL DEFAULT '[]'::jsonb,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- Tenant-Scoped Installed Extensions with Encrypted Credentials
CREATE TABLE IF NOT EXISTS organization_extensions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    org_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    extension_id UUID NOT NULL REFERENCES marketplace_extensions(id) ON DELETE CASCADE,
    is_enabled BOOLEAN NOT NULL DEFAULT TRUE,
    config_encrypted TEXT NOT NULL,
    webhook_secret VARCHAR(128),
    installed_by UUID REFERENCES users(id) ON DELETE SET NULL,
    installed_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT uq_org_extension UNIQUE (org_id, extension_id)
);

-- Unified Activity & Call/Message Audit Log
CREATE TABLE IF NOT EXISTS extension_activity_logs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    org_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    extension_id UUID NOT NULL REFERENCES marketplace_extensions(id) ON DELETE CASCADE,
    channel VARCHAR(64) NOT NULL,
    direction VARCHAR(20) NOT NULL,
    recipient VARCHAR(255),
    sender VARCHAR(255),
    status VARCHAR(50) NOT NULL DEFAULT 'SENT',
    duration_seconds INTEGER DEFAULT 0,
    external_reference_id VARCHAR(128),
    recording_url TEXT,
    payload_summary JSONB DEFAULT '{}'::jsonb,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- ==============================================================================
-- NASVEN AI Staff (Phase 0) — mirrors migration 0036_ai_staff_foundation.sql
-- Fresh-install symmetry: these tables are created here AND by the migration.
-- ==============================================================================

-- 1. Per-organization AI autonomy settings -------------------------------------
CREATE TABLE IF NOT EXISTS org_ai_settings (
    org_id UUID PRIMARY KEY REFERENCES organizations(id) ON DELETE CASCADE,
    autonomy_ceiling VARCHAR(16) NOT NULL DEFAULT 'APPROVE', -- SUGGEST | APPROVE | AUTO | FULL
    default_language VARCHAR(8) NOT NULL DEFAULT 'hi',
    quiet_hours_start TIME NOT NULL DEFAULT '21:00',
    quiet_hours_end TIME NOT NULL DEFAULT '09:00',
    max_actions_per_day INTEGER NOT NULL DEFAULT 200,
    max_calls_per_day INTEGER NOT NULL DEFAULT 20,
    monthly_cost_cap_paise BIGINT NOT NULL DEFAULT 100000,
    kill_switch BOOLEAN NOT NULL DEFAULT FALSE,
    updated_by UUID,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- 2. Agent policies -------------------------------------------------------------
CREATE TABLE IF NOT EXISTS agent_policies (
    policy_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    org_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    name VARCHAR(120) NOT NULL,
    intent_text TEXT NOT NULL,
    policy JSONB NOT NULL,
    autonomy VARCHAR(16) NOT NULL DEFAULT 'APPROVE',
    status VARCHAR(16) NOT NULL DEFAULT 'DRAFT', -- DRAFT | ACTIVE | PAUSED
    trigger_type VARCHAR(16) NOT NULL DEFAULT 'schedule', -- schedule | event | threshold
    next_run_at TIMESTAMPTZ,
    last_run_at TIMESTAMPTZ,
    created_by UUID,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_agent_policies_org_status
    ON agent_policies (org_id, status, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_agent_policies_due
    ON agent_policies (status, next_run_at)
    WHERE status = 'ACTIVE';

CREATE INDEX IF NOT EXISTS idx_agent_policies_event
    ON agent_policies (org_id, trigger_type);

-- 3. Immutable policy version history ------------------------------------------
CREATE TABLE IF NOT EXISTS policy_versions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    org_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    policy_id UUID NOT NULL REFERENCES agent_policies(policy_id) ON DELETE CASCADE,
    version INTEGER NOT NULL,
    intent_text TEXT NOT NULL,
    policy JSONB NOT NULL,
    changed_by UUID,
    change_reason VARCHAR(255),
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT uq_policy_version UNIQUE (policy_id, version)
);

CREATE INDEX IF NOT EXISTS idx_policy_versions_org
    ON policy_versions (org_id, created_at DESC);

-- 4. Policy execution log -------------------------------------------------------
CREATE TABLE IF NOT EXISTS policy_runs (
    run_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    org_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    policy_id UUID REFERENCES agent_policies(policy_id) ON DELETE CASCADE,
    status VARCHAR(16) NOT NULL DEFAULT 'PENDING', -- PENDING | RUNNING | DONE | FAILED | BLOCKED
    trigger_source VARCHAR(16) NOT NULL DEFAULT 'MANUAL', -- SCHEDULE | EVENT | THRESHOLD | MANUAL
    affected_count INTEGER NOT NULL DEFAULT 0,
    actioned_count INTEGER NOT NULL DEFAULT 0,
    error TEXT,
    started_at TIMESTAMPTZ,
    finished_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_policy_runs_org
    ON policy_runs (org_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_policy_runs_policy
    ON policy_runs (policy_id, created_at DESC);

-- 5. Action ledger — everything the AI proposed or did --------------------------
CREATE TABLE IF NOT EXISTS agent_actions (
    action_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    org_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    policy_id UUID REFERENCES agent_policies(policy_id) ON DELETE SET NULL,
    run_id UUID REFERENCES policy_runs(run_id) ON DELETE SET NULL,
    tool VARCHAR(80) NOT NULL,
    entity_type VARCHAR(40),
    entity_id VARCHAR(80),
    channel VARCHAR(20),
    status VARCHAR(24) NOT NULL DEFAULT 'PENDING_APPROVAL',
    -- SUGGESTED | PENDING_APPROVAL | READY | SENT | FAILED | SKIPPED | BLOCKED
    autonomy VARCHAR(16),
    cost_paise INTEGER NOT NULL DEFAULT 0,
    payload JSONB NOT NULL DEFAULT '{}'::jsonb,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_agent_actions_org
    ON agent_actions (org_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_agent_actions_policy
    ON agent_actions (policy_id, created_at DESC);

-- 6. Closed loop — what happened after an action --------------------------------
CREATE TABLE IF NOT EXISTS action_outcomes (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    org_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    action_id UUID NOT NULL REFERENCES agent_actions(action_id) ON DELETE CASCADE,
    event VARCHAR(40) NOT NULL, -- payment.received | attendance.resumed | reply.received
    value_paise BIGINT NOT NULL DEFAULT 0,
    attributed BOOLEAN NOT NULL DEFAULT TRUE,
    occurred_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_action_outcomes_action
    ON action_outcomes (action_id, occurred_at DESC);

CREATE INDEX IF NOT EXISTS idx_action_outcomes_org
    ON action_outcomes (org_id, occurred_at DESC);

-- 7. Reliable internal event bus (outbox pattern) -------------------------------
CREATE TABLE IF NOT EXISTS event_outbox (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    org_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    event_type VARCHAR(60) NOT NULL,
    entity_type VARCHAR(40),
    entity_id VARCHAR(80),
    payload JSONB NOT NULL DEFAULT '{}'::jsonb,
    status VARCHAR(16) NOT NULL DEFAULT 'PENDING', -- PENDING | RUNNING | DONE | FAILED | DEAD
    attempts INTEGER NOT NULL DEFAULT 0,
    max_attempts INTEGER NOT NULL DEFAULT 5,
    next_retry_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    last_error TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    processed_at TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS idx_event_outbox_pending
    ON event_outbox (status, next_retry_at)
    WHERE status = 'PENDING';

CREATE INDEX IF NOT EXISTS idx_event_outbox_org
    ON event_outbox (org_id, created_at DESC);

-- ==============================================================================
-- NASVEN AI Staff (Phase 1, slice 1) — mirrors migration 0037_ai_staff_approvals.sql
-- ==============================================================================

CREATE TABLE IF NOT EXISTS approval_requests (
    approval_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    org_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    policy_id UUID REFERENCES agent_policies(policy_id) ON DELETE CASCADE,
    run_id UUID REFERENCES policy_runs(run_id) ON DELETE SET NULL,
    action_id UUID REFERENCES agent_actions(action_id) ON DELETE SET NULL,
    status VARCHAR(16) NOT NULL DEFAULT 'PENDING', -- PENDING | APPROVED | REJECTED | EXPIRED
    title VARCHAR(160) NOT NULL,
    summary TEXT,
    preview JSONB NOT NULL DEFAULT '{}'::jsonb,
    requested_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    expires_at TIMESTAMPTZ NOT NULL DEFAULT (CURRENT_TIMESTAMP + INTERVAL '48 hours'),
    decided_by UUID,
    decided_at TIMESTAMPTZ,
    decision_note VARCHAR(500),
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- Inbox view: pending items of one org, newest first
CREATE INDEX IF NOT EXISTS idx_approval_requests_inbox
    ON approval_requests (org_id, status, created_at DESC);

-- Expiry sweeper: pending items past their deadline
CREATE INDEX IF NOT EXISTS idx_approval_requests_expiry
    ON approval_requests (status, expires_at)
    WHERE status = 'PENDING';

CREATE INDEX IF NOT EXISTS idx_approval_requests_policy
    ON approval_requests (policy_id, created_at DESC);

-- ==============================================================================
-- NASVEN AI Staff (Phase 1 hardening) — mirrors 0038_ai_staff_org_clock_and_hardening.sql
-- ==============================================================================

ALTER TABLE org_ai_settings
  ADD COLUMN IF NOT EXISTS timezone VARCHAR(64) NOT NULL DEFAULT 'Asia/Kolkata';

ALTER TABLE approval_requests
  ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP;

ALTER TABLE policy_runs
  ADD COLUMN IF NOT EXISTS source_event_id UUID;

CREATE INDEX IF NOT EXISTS idx_policy_runs_source_event
  ON policy_runs (policy_id, source_event_id)
  WHERE source_event_id IS NOT NULL;

-- ==============================================================================
-- AI Copilot Chat Engine & Universal Cross-Module Mesh (Migration 0039)
-- ==============================================================================

CREATE TABLE IF NOT EXISTS ai_chat_conversations (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    org_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    title VARCHAR(255) NOT NULL DEFAULT 'New Conversation',
    context_metadata JSONB DEFAULT '{}'::jsonb,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS ai_chat_messages (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    conversation_id UUID NOT NULL REFERENCES ai_chat_conversations(id) ON DELETE CASCADE,
    org_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    role VARCHAR(20) NOT NULL,
    content TEXT NOT NULL,
    tool_calls JSONB DEFAULT '[]'::jsonb,
    tool_results JSONB DEFAULT '[]'::jsonb,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_ai_chat_conv_org_user 
    ON ai_chat_conversations (org_id, user_id, updated_at DESC);

CREATE INDEX IF NOT EXISTS idx_ai_chat_msg_conv 
    ON ai_chat_messages (conversation_id, created_at ASC);

CREATE INDEX IF NOT EXISTS idx_desk_tickets_contact 
    ON desk_tickets (contact_id);

-- ==============================================================================
-- Cross-module mesh FKs added by migration 0039 (kept here for fresh-install
-- symmetry, Rule 04 §6). ALTER is used so table ordering never matters.
-- ==============================================================================
ALTER TABLE extension_activity_logs
  ADD COLUMN IF NOT EXISTS contact_id UUID REFERENCES crm_contacts(id) ON DELETE SET NULL;

ALTER TABLE lms_batch_students
  ADD COLUMN IF NOT EXISTS contact_id UUID REFERENCES crm_contacts(id) ON DELETE SET NULL;

-- AI Staff messaging guardrails — mirrors migration 0040 (Rule 04 §6)
CREATE TABLE IF NOT EXISTS messaging_opt_outs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    org_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    phone VARCHAR(30) NOT NULL,
    channel VARCHAR(16) NOT NULL DEFAULT 'ALL', -- WHATSAPP | ALL
    reason VARCHAR(255),
    created_by UUID,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT uq_messaging_opt_out UNIQUE (org_id, phone, channel)
);

CREATE INDEX IF NOT EXISTS idx_messaging_opt_outs_org_phone
    ON messaging_opt_outs (org_id, phone);

CREATE TABLE IF NOT EXISTS messaging_consents (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    org_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    phone VARCHAR(30) NOT NULL,
    purpose VARCHAR(40) NOT NULL, -- ABSENCE_ALERT | FEE_REMINDER | MARKETING
    granted BOOLEAN NOT NULL DEFAULT TRUE,
    source VARCHAR(40) NOT NULL DEFAULT 'ADMISSION_FORM',
    granted_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    revoked_at TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS idx_messaging_consents_org_phone
    ON messaging_consents (org_id, phone, purpose);

CREATE TABLE IF NOT EXISTS message_dispatch_log (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    org_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    action_id UUID REFERENCES agent_actions(action_id) ON DELETE SET NULL,
    channel VARCHAR(16) NOT NULL,
    recipient VARCHAR(30) NOT NULL,
    template_key VARCHAR(60) NOT NULL,
    status VARCHAR(16) NOT NULL, -- SENT | SIMULATED | SKIPPED | FAILED
    reason VARCHAR(160),
    provider_ref VARCHAR(120),
    sent_on DATE NOT NULL DEFAULT CURRENT_DATE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_message_dispatch_org
    ON message_dispatch_log (org_id, created_at DESC);

-- One message per action, recipient and template per day. This is the dedupe
-- key: a retried run cannot message the same parent twice.
CREATE UNIQUE INDEX IF NOT EXISTS uq_message_dispatch_once_per_day
    ON message_dispatch_log (org_id, action_id, recipient, template_key, sent_on)
    WHERE action_id IS NOT NULL;

-- =============================================================================
-- Client Portal — Connection Vault (migration 0042, Rule 16)
-- =============================================================================
CREATE TABLE IF NOT EXISTS portal_connections (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    org_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    provider VARCHAR(50) NOT NULL, -- 'github' | 'cloudflare' | 'whatsapp' | 'razorpay'
    external_id VARCHAR(255),
    scopes TEXT[] DEFAULT '{}',
    secret_ciphertext TEXT NOT NULL,
    secret_iv VARCHAR(64) NOT NULL,
    key_version INTEGER NOT NULL DEFAULT 1,
    status VARCHAR(30) NOT NULL DEFAULT 'ACTIVE', -- ACTIVE | EXPIRED | REVOKED
    last_verified_at TIMESTAMPTZ,
    expires_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT uq_portal_connection_org_provider UNIQUE (org_id, provider)
);

CREATE INDEX IF NOT EXISTS idx_portal_conn_org_created
    ON portal_connections (org_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_portal_conn_status
    ON portal_connections (status);

-- =============================================================================
-- Client Portal — Projects, Runs & Audit (migration 0043, Rule 16)
-- =============================================================================
CREATE TABLE IF NOT EXISTS portal_projects (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    org_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    name VARCHAR(150) NOT NULL,
    target_type VARCHAR(50) NOT NULL, -- 'cloudflare_pages' | 'nasven_vps'
    repo_full_name VARCHAR(255) NOT NULL,
    hosting_ref VARCHAR(255),
    db_ref VARCHAR(255),
    domain VARCHAR(255) NOT NULL,
    status VARCHAR(30) NOT NULL DEFAULT 'INITIALIZING',
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_portal_projects_org_created
    ON portal_projects (org_id, created_at DESC);

CREATE UNIQUE INDEX IF NOT EXISTS uq_portal_projects_org_domain
    ON portal_projects (org_id, domain);

CREATE TABLE IF NOT EXISTS portal_runs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    org_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    project_id UUID NOT NULL REFERENCES portal_projects(id) ON DELETE CASCADE,
    kind VARCHAR(50) NOT NULL, -- 'DEPLOY' | 'MIGRATE' | 'BACKUP'
    status VARCHAR(30) NOT NULL DEFAULT 'PENDING', -- PENDING | RUNNING | COMPLETED | FAILED
    started_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    finished_at TIMESTAMPTZ,
    log_ref TEXT,
    error TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_portal_runs_org_project
    ON portal_runs (org_id, project_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_portal_runs_pending
    ON portal_runs (org_id, created_at DESC)
    WHERE status IN ('PENDING', 'RUNNING');

CREATE TABLE IF NOT EXISTS portal_audit_log (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    org_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    actor VARCHAR(150) NOT NULL,
    actor_type VARCHAR(20) NOT NULL, -- 'HUMAN' | 'AGENT'
    action VARCHAR(100) NOT NULL,
    target VARCHAR(150) NOT NULL,
    meta_jsonb JSONB DEFAULT '{}'::jsonb,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_portal_audit_org_created
    ON portal_audit_log (org_id, created_at DESC);

-- ---------------------------------------------------------------------------
-- Razorpay payments (mirrors migrations 0051 and 0052)
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS razorpay_plans (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    plan_code VARCHAR(60) NOT NULL UNIQUE,
    razorpay_plan_id VARCHAR(60) UNIQUE,
    name VARCHAR(160) NOT NULL,
    description TEXT,
    amount_paise BIGINT NOT NULL CHECK (amount_paise >= 100),
    currency VARCHAR(10) NOT NULL DEFAULT 'INR',
    period VARCHAR(20) NOT NULL DEFAULT 'monthly',
    interval_count INTEGER NOT NULL DEFAULT 1 CHECK (interval_count >= 1),
    product_kind VARCHAR(40) NOT NULL DEFAULT 'astrology_plan',
    source VARCHAR(20) NOT NULL DEFAULT 'code',
    status VARCHAR(20) NOT NULL DEFAULT 'ACTIVE',
    notes JSONB NOT NULL DEFAULT '{}'::jsonb,
    synced_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS payment_products (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    product_code VARCHAR(80) NOT NULL UNIQUE,
    name VARCHAR(160) NOT NULL,
    description TEXT,
    product_kind VARCHAR(40) NOT NULL DEFAULT 'astrology_report',
    amount_paise BIGINT NOT NULL CHECK (amount_paise >= 100),
    currency VARCHAR(10) NOT NULL DEFAULT 'INR',
    status VARCHAR(20) NOT NULL DEFAULT 'ACTIVE',
    notes JSONB NOT NULL DEFAULT '{}'::jsonb,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS razorpay_orders (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    org_id UUID REFERENCES organizations(id) ON DELETE CASCADE,
    user_id UUID REFERENCES users(id) ON DELETE SET NULL,
    product_kind VARCHAR(40) NOT NULL,
    product_ref VARCHAR(120),
    plan_code VARCHAR(60),
    amount_paise BIGINT NOT NULL CHECK (amount_paise >= 100),
    currency VARCHAR(10) NOT NULL DEFAULT 'INR',
    receipt VARCHAR(80) NOT NULL UNIQUE,
    razorpay_order_id VARCHAR(60) UNIQUE,
    status VARCHAR(20) NOT NULL DEFAULT 'CREATED',
    notes JSONB NOT NULL DEFAULT '{}'::jsonb,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS razorpay_payments (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    order_id UUID REFERENCES razorpay_orders(id) ON DELETE CASCADE,
    razorpay_payment_id VARCHAR(60) NOT NULL UNIQUE,
    razorpay_order_id VARCHAR(60),
    amount_paise BIGINT NOT NULL CHECK (amount_paise >= 0),
    currency VARCHAR(10) NOT NULL DEFAULT 'INR',
    method VARCHAR(30),
    status VARCHAR(30) NOT NULL DEFAULT 'CREATED',
    error_code VARCHAR(60),
    error_description TEXT,
    captured_at TIMESTAMPTZ,
    raw JSONB NOT NULL DEFAULT '{}'::jsonb,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS razorpay_subscriptions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    org_id UUID REFERENCES organizations(id) ON DELETE CASCADE,
    user_id UUID REFERENCES users(id) ON DELETE SET NULL,
    plan_code VARCHAR(60) NOT NULL,
    razorpay_plan_id VARCHAR(60),
    razorpay_subscription_id VARCHAR(60) NOT NULL UNIQUE,
    status VARCHAR(30) NOT NULL DEFAULT 'CREATED',
    total_count INTEGER,
    paid_count INTEGER NOT NULL DEFAULT 0,
    current_start TIMESTAMPTZ,
    current_end TIMESTAMPTZ,
    short_url TEXT,
    notes JSONB NOT NULL DEFAULT '{}'::jsonb,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS razorpay_webhook_events (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    event_id VARCHAR(120) NOT NULL UNIQUE,
    event_type VARCHAR(80) NOT NULL,
    signature_valid BOOLEAN NOT NULL DEFAULT false,
    processed BOOLEAN NOT NULL DEFAULT false,
    error TEXT,
    payload JSONB NOT NULL DEFAULT '{}'::jsonb,
    received_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    processed_at TIMESTAMPTZ
);

-- =============================================================================
-- Astrology Consultancy Services & Appointment Bookings (migration 0053)
-- =============================================================================
CREATE TABLE IF NOT EXISTS astrology_consultation_services (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    org_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    slug VARCHAR(80) NOT NULL,
    title VARCHAR(160) NOT NULL,
    subtitle TEXT,
    duration_minutes INTEGER NOT NULL DEFAULT 30 CHECK (duration_minutes >= 10),
    fee_paise BIGINT NOT NULL DEFAULT 0 CHECK (fee_paise >= 0),
    currency VARCHAR(10) NOT NULL DEFAULT 'INR',
    product_code VARCHAR(80),
    supported_modes TEXT[] NOT NULL DEFAULT ARRAY['video', 'call', 'in_person'],
    sort_order INTEGER NOT NULL DEFAULT 0,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT uq_astro_consult_service_org_slug UNIQUE (org_id, slug)
);

CREATE TABLE IF NOT EXISTS astrology_appointments (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    org_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    service_id UUID REFERENCES astrology_consultation_services(id) ON DELETE SET NULL,
    user_id UUID REFERENCES users(id) ON DELETE SET NULL,
    crm_contact_id UUID REFERENCES crm_contacts(id) ON DELETE SET NULL,
    order_id UUID REFERENCES razorpay_orders(id) ON DELETE SET NULL,
    token VARCHAR(32) NOT NULL UNIQUE,
    client_name VARCHAR(150) NOT NULL,
    phone VARCHAR(30) NOT NULL,
    email VARCHAR(255),
    birth_date VARCHAR(20),
    birth_time VARCHAR(20),
    birth_place VARCHAR(160),
    latitude DOUBLE PRECISION,
    longitude DOUBLE PRECISION,
    timezone_offset DOUBLE PRECISION DEFAULT 5.5,
    topic VARCHAR(120) NOT NULL DEFAULT 'general',
    consultation_mode VARCHAR(20) NOT NULL DEFAULT 'call'
        CHECK (consultation_mode IN ('video', 'call', 'in_person')),
    preferred_date VARCHAR(20) NOT NULL,
    preferred_slot VARCHAR(40) NOT NULL,
    notes TEXT,
    fee_paise BIGINT NOT NULL DEFAULT 0 CHECK (fee_paise >= 0),
    currency VARCHAR(10) NOT NULL DEFAULT 'INR',
    payment_status VARCHAR(20) NOT NULL DEFAULT 'FREE'
        CHECK (payment_status IN ('FREE', 'PENDING', 'PAID', 'REFUNDED')),
    status VARCHAR(20) NOT NULL DEFAULT 'PENDING'
        CHECK (status IN ('PENDING', 'CONFIRMED', 'COMPLETED', 'CANCELLED')),
    meeting_link TEXT,
    admin_notes TEXT,
    confirmed_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- ==============================================================================
-- Sovereign Offline Mobile Delta Sync & Audit Engine (Rule 17)
-- ==============================================================================

CREATE TABLE IF NOT EXISTS mobile_sync_records (
    org_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    app_name VARCHAR(50) NOT NULL DEFAULT 'astrology_offline',
    table_name VARCHAR(64) NOT NULL,
    id UUID NOT NULL,
    owner_user_id UUID REFERENCES users(id) ON DELETE SET NULL,
    device_id VARCHAR(128),
    payload JSONB NOT NULL DEFAULT '{}'::jsonb,
    sync_status VARCHAR(20) NOT NULL DEFAULT 'SYNCED'
        CHECK (sync_status IN ('PENDING', 'SYNCED', 'CONFLICT')),
    is_deleted BOOLEAN NOT NULL DEFAULT FALSE,
    client_created_at TIMESTAMPTZ NOT NULL,
    client_updated_at TIMESTAMPTZ NOT NULL,
    crm_contact_id UUID REFERENCES crm_contacts(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT pk_mobile_sync_records PRIMARY KEY (org_id, app_name, table_name, id)
);

CREATE TABLE IF NOT EXISTS sync_audit_logs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    org_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    actor_user_id UUID REFERENCES users(id) ON DELETE SET NULL,
    device_id VARCHAR(128),
    app_name VARCHAR(50) NOT NULL DEFAULT 'astrology_offline',
    table_name VARCHAR(64) NOT NULL,
    record_id UUID NOT NULL,
    action VARCHAR(32) NOT NULL
        CHECK (action IN ('PUSH_ACCEPTED', 'PUSH_REJECTED', 'CONFLICT_FLAGGED', 'DELETE_PROPAGATED', 'PULL_SERVED')),
    outcome VARCHAR(48) NOT NULL,
    client_updated_at TIMESTAMPTZ,
    server_updated_at TIMESTAMPTZ,
    details JSONB NOT NULL DEFAULT '{}'::jsonb,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- ==============================================================================
-- Core Billing Invoices (migration 0058)
-- Subscription/GST receipts for retained Vedic & Core products. Replaces the
-- retired Books ledger, which is read-only until the Phase D4 safe-drop.
-- ==============================================================================
CREATE TABLE IF NOT EXISTS billing_invoices (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    org_id UUID NOT NULL REFERENCES organizations(id) ON DELETE RESTRICT,
    invoice_number VARCHAR(80) NOT NULL,
    customer_name VARCHAR(150) NOT NULL,
    customer_email VARCHAR(150),
    subtotal_amount NUMERIC(14, 2) NOT NULL DEFAULT 0.00,
    tax_amount NUMERIC(14, 2) NOT NULL DEFAULT 0.00,
    total_amount NUMERIC(14, 2) NOT NULL DEFAULT 0.00,
    paid_amount NUMERIC(14, 2) NOT NULL DEFAULT 0.00,
    currency VARCHAR(10) NOT NULL DEFAULT 'INR',
    status VARCHAR(30) NOT NULL DEFAULT 'DRAFT',
    line_items JSONB NOT NULL DEFAULT '[]'::jsonb,
    source_module VARCHAR(50) NOT NULL DEFAULT 'subscriptions',
    source_ref_id VARCHAR(100),
    payment_method VARCHAR(50),
    paid_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT uq_billing_invoice_org_no UNIQUE (org_id, invoice_number)
);

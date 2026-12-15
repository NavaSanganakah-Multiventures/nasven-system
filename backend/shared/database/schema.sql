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
    -- Opaque client device identity for the "logged-in devices" screen.
    device_id VARCHAR(128),
    device_name VARCHAR(120),
    platform VARCHAR(32),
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
    attempts INTEGER NOT NULL DEFAULT 0,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- Durable login/2FA brute-force lockout shared by every API instance.
CREATE TABLE IF NOT EXISTS login_attempts (
    identifier VARCHAR(255) PRIMARY KEY,
    failed_attempts INTEGER NOT NULL DEFAULT 0,
    locked_until TIMESTAMPTZ,
    last_attempt_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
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
    gateway VARCHAR(20) NOT NULL DEFAULT 'RAZORPAY',
    last_payment_id VARCHAR(80),
    cancel_at_period_end BOOLEAN NOT NULL DEFAULT FALSE,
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
-- Astrology NASA core: subscription plans + API keys (migrations 0018/0020,
-- hashes-only since 0064, plaintext column dropped in 0065)
-- =============================================================================
CREATE TABLE IF NOT EXISTS astrology_plans (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name VARCHAR(50) NOT NULL UNIQUE,
    dashboard_limit INTEGER NOT NULL,
    api_limit INTEGER NOT NULL,
    price_inr NUMERIC(10, 2) NOT NULL DEFAULT 0,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

INSERT INTO astrology_plans (name, dashboard_limit, api_limit, price_inr) VALUES
    ('free', 100, 50, 0),
    ('pro', 1000, 5000, 999),
    ('acharya', 5000, 25000, 1999),
    ('enterprise', 100000, 1000000, -1)
ON CONFLICT (name) DO NOTHING;

CREATE TABLE IF NOT EXISTS astrology_api_keys (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    api_key_hash VARCHAR(64),
    api_key_last4 VARCHAR(4),
    status VARCHAR(20) NOT NULL DEFAULT 'active',
    plan_type VARCHAR(50) NOT NULL DEFAULT 'free' REFERENCES astrology_plans(name),
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE UNIQUE INDEX IF NOT EXISTS uq_astro_api_keys_hash
    ON astrology_api_keys (api_key_hash) WHERE api_key_hash IS NOT NULL;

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
    source_channel VARCHAR(40) NOT NULL DEFAULT 'astrology'
        CHECK (source_channel IN ('astrology', 'acharypdt')),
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
-- retired Books ledger, which was dropped in Phase D4 via migration 0060.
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

-- ==============================================================================
-- OAuth 2.0 Authorization-Code Clients & Grants (migration 0062)
-- NASVEN is its own identity provider; only digests of client secrets and
-- single-use authorization codes are stored.
-- ==============================================================================
CREATE TABLE IF NOT EXISTS oauth_clients (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    client_id VARCHAR(80) NOT NULL UNIQUE,
    client_secret_hash VARCHAR(128),
    name VARCHAR(120) NOT NULL,
    redirect_uris TEXT[] NOT NULL,
    is_public BOOLEAN NOT NULL DEFAULT FALSE,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS oauth_authorization_codes (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    code_hash VARCHAR(128) NOT NULL UNIQUE,
    client_id VARCHAR(80) NOT NULL REFERENCES oauth_clients(client_id) ON DELETE CASCADE,
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    redirect_uri TEXT NOT NULL,
    scope TEXT NOT NULL DEFAULT 'openid profile email',
    nonce VARCHAR(256),
    code_challenge VARCHAR(128),
    code_challenge_method VARCHAR(10),
    expires_at TIMESTAMPTZ NOT NULL,
    consumed_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_oauth_codes_client
    ON oauth_authorization_codes (client_id);

CREATE INDEX IF NOT EXISTS idx_oauth_codes_expiry
    ON oauth_authorization_codes (expires_at);

-- ==============================================================================
-- Zoho Payments Sessions & Webhooks (migration 0067)
-- ==============================================================================
CREATE TABLE IF NOT EXISTS zoho_payment_sessions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    org_id UUID REFERENCES organizations(id) ON DELETE CASCADE,
    user_id UUID REFERENCES users(id) ON DELETE SET NULL,
    product_kind VARCHAR(40) NOT NULL,
    product_ref VARCHAR(120),
    plan_code VARCHAR(60),
    amount_paise BIGINT NOT NULL CHECK (amount_paise >= 100),
    currency VARCHAR(10) NOT NULL DEFAULT 'INR',
    reference_number VARCHAR(80) NOT NULL UNIQUE,
    zoho_session_id VARCHAR(120) UNIQUE,
    zoho_payment_id VARCHAR(120) UNIQUE,
    status VARCHAR(30) NOT NULL DEFAULT 'CREATED'
        CHECK (status IN ('CREATED', 'PENDING', 'PAID', 'FAILED', 'EXPIRED', 'REFUNDED')),
    notes JSONB NOT NULL DEFAULT '{}'::jsonb,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS zoho_webhook_events (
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

-- ==============================================================================
-- Migration: 0013_universal_subscriptions_and_smtp.sql
-- Description: Universal Multi-Module Dynamic Subscription Engine & Custom SMTP
-- ==============================================================================

-- 1. Universal Subscription Plans Master
CREATE TABLE IF NOT EXISTS subscription_plans (
    plan_id VARCHAR(64) PRIMARY KEY,
    name VARCHAR(128) NOT NULL,
    slug VARCHAR(64) NOT NULL UNIQUE,
    module_scope VARCHAR(32) NOT NULL DEFAULT 'LMS', -- 'LMS', 'CRM', 'BOOKS', 'DESK', 'ALL_IN_ONE'
    description TEXT,
    price_monthly NUMERIC(10,2) NOT NULL DEFAULT 0.00,
    price_yearly NUMERIC(10,2) NOT NULL DEFAULT 0.00,
    currency VARCHAR(3) NOT NULL DEFAULT 'INR',
    max_users INTEGER NOT NULL DEFAULT 5,
    max_students INTEGER NOT NULL DEFAULT 50, -- -1 for unlimited
    max_courses INTEGER NOT NULL DEFAULT 2,    -- -1 for unlimited
    max_storage_mb INTEGER NOT NULL DEFAULT 1024,
    features JSONB NOT NULL DEFAULT '{}'::jsonb,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    is_public BOOLEAN NOT NULL DEFAULT TRUE,
    sort_order INTEGER NOT NULL DEFAULT 0,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_plans_scope_active 
  ON subscription_plans (module_scope, is_active, sort_order);

-- 2. Tenant Subscriptions Mapping
CREATE TABLE IF NOT EXISTS organization_subscriptions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    org_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    plan_id VARCHAR(64) NOT NULL REFERENCES subscription_plans(plan_id),
    status VARCHAR(32) NOT NULL DEFAULT 'ACTIVE', -- 'ACTIVE', 'TRIAL', 'PAST_DUE', 'CANCELLED'
    billing_cycle VARCHAR(16) NOT NULL DEFAULT 'MONTHLY', -- 'MONTHLY', 'YEARLY', 'LIFETIME'
    current_period_start TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    current_period_end TIMESTAMPTZ,
    custom_features_override JSONB DEFAULT '{}'::jsonb,
    auto_renew BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT uq_org_plan UNIQUE (org_id, plan_id)
);

CREATE INDEX IF NOT EXISTS idx_org_subscriptions 
  ON organization_subscriptions (org_id, status);

-- 3. Custom Organization SMTP Settings (AES-256-GCM Encrypted)
CREATE TABLE IF NOT EXISTS organization_smtp_settings (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    org_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    host VARCHAR(255) NOT NULL,
    port INTEGER NOT NULL DEFAULT 587,
    secure BOOLEAN NOT NULL DEFAULT FALSE,
    auth_user VARCHAR(255) NOT NULL,
    auth_password_enc TEXT NOT NULL,
    from_email VARCHAR(255) NOT NULL,
    from_name VARCHAR(150),
    reply_to VARCHAR(255),
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    last_tested_at TIMESTAMPTZ,
    last_test_status VARCHAR(32), -- 'SUCCESS', 'FAILED'
    last_error_message TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT uq_org_smtp UNIQUE (org_id)
);

CREATE INDEX IF NOT EXISTS idx_org_smtp 
  ON organization_smtp_settings (org_id, is_active);

-- 4. Seed Dynamic Initial Plans
INSERT INTO subscription_plans (
    plan_id, name, slug, module_scope, description,
    price_monthly, price_yearly, max_users, max_students, max_courses,
    max_storage_mb, features, sort_order
) VALUES
(
    'plan_lms_community_free',
    'Community Gurukul (Free)',
    'lms-community-free',
    'LMS',
    'Essential digital LMS for village gurukuls and small educational trusts',
    0.00, 0.00, 2, 50, 2, 1024,
    '{"lms_core": true, "live_webrtc_classes": false, "collaborative_whiteboard": false, "school_scholar_register": false, "school_tc_engine": false, "custom_smtp_server": false}'::jsonb,
    1
),
(
    'plan_lms_gurukul_pro',
    'Gurukul Digital Pro',
    'lms-gurukul-pro',
    'LMS',
    'Complete live video classrooms, collaborative whiteboard, quizzes & gamification',
    1999.00, 19990.00, 10, 500, -1, 10240,
    '{"lms_core": true, "live_webrtc_classes": true, "collaborative_whiteboard": true, "school_scholar_register": false, "school_tc_engine": false, "custom_smtp_server": false}'::jsonb,
    2
),
(
    'plan_lms_school_enterprise',
    'School ERP Enterprise',
    'lms-school-enterprise',
    'LMS',
    'Full statutory school management with Scholar Register, TC Engine, and Custom SMTP',
    4999.00, 49990.00, 50, -1, -1, 51200,
    '{"lms_core": true, "live_webrtc_classes": true, "collaborative_whiteboard": true, "school_scholar_register": true, "school_tc_engine": true, "custom_smtp_server": true}'::jsonb,
    3
),
(
    'plan_nasven_all_in_one_master',
    'NASVEN Universal Master Suite',
    'all-in-one-suite',
    'ALL_IN_ONE',
    'All-inclusive enterprise suite: Full LMS + School ERP + CRM + Books GST + Desk + Custom SMTP',
    9999.00, 99990.00, -1, -1, -1, 102400,
    '{"modules": {"lms": true, "crm": true, "books": true, "desk": true}, "lms_core": true, "live_webrtc_classes": true, "collaborative_whiteboard": true, "school_scholar_register": true, "school_tc_engine": true, "custom_smtp_server": true}'::jsonb,
    4
)
ON CONFLICT (plan_id) DO NOTHING;

-- 5. Seed Master Org (00000000-0000-0000-0000-000000000001) with All-in-One Master Suite
INSERT INTO organization_subscriptions (
    org_id, plan_id, status, billing_cycle, current_period_end
) VALUES (
    '00000000-0000-0000-0000-000000000001',
    'plan_nasven_all_in_one_master',
    'ACTIVE',
    'LIFETIME',
    NULL
)
ON CONFLICT (org_id, plan_id) DO NOTHING;


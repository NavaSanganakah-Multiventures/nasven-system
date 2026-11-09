-- ==============================================================================
-- Migration: 0032_marketplace_and_extension_ecosystem.sql
-- Description: Zero-Impact Extensible Marketplace & Integration Framework
--   * marketplace_extensions: Master catalog of installable communication and utility apps
--   * organization_extensions: Tenant-scoped installations with AES-256 encrypted credentials
--   * extension_activity_logs: Unified audit trail of calls, SMS, WhatsApp, and webhook traffic
-- Additive only — no breaking changes. Atomic via BEGIN...COMMIT.
-- ==============================================================================

BEGIN;

-- 1. Master Extensions Directory
CREATE TABLE IF NOT EXISTS marketplace_extensions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    slug VARCHAR(64) NOT NULL UNIQUE,
    name VARCHAR(128) NOT NULL,
    category VARCHAR(64) NOT NULL, -- 'MESSAGING', 'TELEPHONY', 'PAYMENTS', 'UTILITY'
    provider VARCHAR(64) NOT NULL, -- 'META', 'PLIVO', 'ZOHO', 'RAZORPAY'
    description TEXT,
    icon_url VARCHAR(255),
    required_fields JSONB NOT NULL DEFAULT '[]'::jsonb,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- 2. Tenant-Scoped Installed Extensions with Encrypted Credentials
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

-- 3. Unified Activity & Call/Message Audit Log
CREATE TABLE IF NOT EXISTS extension_activity_logs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    org_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    extension_id UUID NOT NULL REFERENCES marketplace_extensions(id) ON DELETE CASCADE,
    channel VARCHAR(64) NOT NULL, -- 'WHATSAPP', 'VOICE_CALL', 'SMS', 'ARATTAI'
    direction VARCHAR(20) NOT NULL, -- 'INBOUND', 'OUTBOUND'
    recipient VARCHAR(255),
    sender VARCHAR(255),
    status VARCHAR(50) NOT NULL DEFAULT 'SENT', -- 'INITIATED', 'RINGING', 'ANSWERED', 'COMPLETED', 'SENT', 'DELIVERED', 'FAILED'
    duration_seconds INTEGER DEFAULT 0,
    external_reference_id VARCHAR(128),
    recording_url TEXT,
    payload_summary JSONB DEFAULT '{}'::jsonb,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- 4. Composite B-Tree Performance Indexes
CREATE INDEX IF NOT EXISTS idx_marketplace_extensions_slug 
    ON marketplace_extensions (slug);

CREATE INDEX IF NOT EXISTS idx_marketplace_extensions_cat 
    ON marketplace_extensions (category, is_active);

CREATE INDEX IF NOT EXISTS idx_org_extensions_org 
    ON organization_extensions (org_id, is_enabled);

CREATE INDEX IF NOT EXISTS idx_org_extensions_ext 
    ON organization_extensions (extension_id);

CREATE INDEX IF NOT EXISTS idx_extension_logs_org 
    ON extension_activity_logs (org_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_extension_logs_channel 
    ON extension_activity_logs (channel, status);

CREATE INDEX IF NOT EXISTS idx_extension_logs_ref 
    ON extension_activity_logs (external_reference_id);

-- 5. Seed Core Extensions Catalog
INSERT INTO marketplace_extensions (slug, name, category, provider, description, icon_url, required_fields)
VALUES 
(
    'whatsapp-cloud',
    'WhatsApp Cloud API (Meta)',
    'MESSAGING',
    'META',
    'Official Meta WhatsApp Business Cloud API for high-volume automated customer conversations, templates, and CRM sync.',
    '/icons/whatsapp.svg',
    '["phoneNumberId", "accessToken", "businessAccountId", "webhookVerifyToken"]'::jsonb
),
(
    'plivo-voice-sms',
    'Plivo Telephony & Voice Calling',
    'TELEPHONY',
    'PLIVO',
    'Enterprise Cloud Telephony with 1-Click CRM Voice Calling, Call Recording, IVR, and global carrier-grade SMS delivery.',
    '/icons/plivo.svg',
    '["authId", "authToken", "callerIdNumber"]'::jsonb
),
(
    'arattai-chat',
    'Arattai Sovereign Messenger',
    'MESSAGING',
    'ZOHO',
    'Indigenous Indian secure messaging platform for rapid CRM alerts, lead engagement, and group communication.',
    '/icons/arattai.svg',
    '["botToken", "webhookSecret"]'::jsonb
)
ON CONFLICT (slug) DO UPDATE 
SET name = EXCLUDED.name,
    description = EXCLUDED.description,
    required_fields = EXCLUDED.required_fields;

COMMIT;


-- ==============================================================================
-- Migration: 0030_security_audit_logs.sql
-- Description: Centralized In-House Security Audit Trail & Event Monitoring Engine
--   * security_audit_logs: Immutable log of logins, 2FA events, password changes,
--     session revocations, rate limit lockouts, and suspicious IP accesses.
-- Additive only — no breaking changes. Atomic via BEGIN...COMMIT.
-- ==============================================================================

BEGIN;

CREATE TABLE IF NOT EXISTS security_audit_logs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    org_id UUID REFERENCES organizations(id) ON DELETE SET NULL,
    user_id UUID REFERENCES users(id) ON DELETE SET NULL,
    email VARCHAR(255) NOT NULL,
    event_type VARCHAR(64) NOT NULL,
    severity VARCHAR(20) NOT NULL DEFAULT 'INFO', -- 'INFO', 'WARNING', 'CRITICAL'
    ip_address VARCHAR(128),
    user_agent TEXT,
    device_summary VARCHAR(128),
    metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_security_audit_org
    ON security_audit_logs (org_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_security_audit_user
    ON security_audit_logs (user_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_security_audit_email
    ON security_audit_logs (email, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_security_audit_created
    ON security_audit_logs (created_at DESC);

CREATE INDEX IF NOT EXISTS idx_security_audit_event
    ON security_audit_logs (event_type, created_at DESC);

COMMIT;

-- ==============================================================================
-- NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
-- Migration 0042: Client Portal — Connection Vault
-- Per-client third-party connections (GitHub App, Cloudflare, WhatsApp, Razorpay)
-- Rule 04 (additive only), Rule 07 (secrets), Rule 10 (org_id + B-Tree), Rule 16
-- ==============================================================================

BEGIN;

-- 1. Connection Vault
-- One row per (org, provider). The credential itself is never stored in clear:
-- AES-256-GCM ciphertext + per-row IV + key_version (Rule 16 §3).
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

-- 2. Billion-record lookup bounds (Rule 10 §1) + status scan for the console
CREATE INDEX IF NOT EXISTS idx_portal_conn_org_created
    ON portal_connections (org_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_portal_conn_status
    ON portal_connections (status);

COMMIT;

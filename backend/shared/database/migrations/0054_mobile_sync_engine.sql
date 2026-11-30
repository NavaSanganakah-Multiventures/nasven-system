-- ==============================================================================
-- NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
-- Migration 0054: Rule 17 Sovereign Offline Mobile Delta Sync & Audit Engine
-- Rule 04 (additive only, org_id + composite B-Tree index), Rule 09 (CRM mesh)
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

CREATE INDEX IF NOT EXISTS idx_mobile_sync_org_updated
    ON mobile_sync_records (org_id, updated_at DESC);

CREATE INDEX IF NOT EXISTS idx_mobile_sync_org_created
    ON mobile_sync_records (org_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_mobile_sync_app_pull
    ON mobile_sync_records (org_id, app_name, updated_at ASC, id ASC);

CREATE INDEX IF NOT EXISTS idx_sync_audit_org_created
    ON sync_audit_logs (org_id, created_at DESC);

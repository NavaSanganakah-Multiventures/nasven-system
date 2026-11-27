-- ==============================================================================
-- NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
-- Migration 0051: Tenant Sites — Multi-Tenant Website Platform (Core)
-- Registry of tenant websites, revision history and the publish review queue.
-- Reuses subscription_plans / organization_subscriptions (migration 0013);
-- only a quarterly price column is added there, additively.
-- Rule 04 (additive only), Rule 10 (org_id + index), Rule 18 (PostgreSQL only)
-- ==============================================================================

BEGIN;

CREATE TABLE IF NOT EXISTS ts_tenant_sites (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    org_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    slug VARCHAR(63) NOT NULL,
    custom_domain VARCHAR(255),
    display_name VARCHAR(150) NOT NULL,
    theme VARCHAR(32) NOT NULL DEFAULT 'vedic',
    content JSONB NOT NULL DEFAULT '{}'::jsonb,
    status VARCHAR(20) NOT NULL DEFAULT 'DRAFT',
    is_verified BOOLEAN NOT NULL DEFAULT FALSE,
    published_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT uq_ts_site_slug UNIQUE (slug),
    CONSTRAINT uq_ts_site_domain UNIQUE (custom_domain),
    CONSTRAINT ck_ts_site_status
        CHECK (status IN ('DRAFT', 'PENDING_REVIEW', 'PUBLISHED', 'SUSPENDED')),
    CONSTRAINT ck_ts_site_slug_format
        CHECK (slug ~ '^[a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?$')
);

CREATE INDEX IF NOT EXISTS idx_ts_sites_org ON ts_tenant_sites (org_id, status);
CREATE INDEX IF NOT EXISTS idx_ts_sites_status ON ts_tenant_sites (status, updated_at DESC);

CREATE TABLE IF NOT EXISTS ts_site_revisions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    site_id UUID NOT NULL REFERENCES ts_tenant_sites(id) ON DELETE CASCADE,
    revision_no INTEGER NOT NULL,
    content JSONB NOT NULL DEFAULT '{}'::jsonb,
    theme VARCHAR(32),
    created_by UUID,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT uq_ts_revision_no UNIQUE (site_id, revision_no)
);

CREATE INDEX IF NOT EXISTS idx_ts_revisions_site ON ts_site_revisions (site_id, revision_no DESC);

CREATE TABLE IF NOT EXISTS ts_publish_queue (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    site_id UUID NOT NULL REFERENCES ts_tenant_sites(id) ON DELETE CASCADE,
    requested_by UUID,
    state VARCHAR(20) NOT NULL DEFAULT 'QUEUED',
    review_notes TEXT,
    reviewed_by UUID,
    reviewed_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT ck_ts_queue_state
        CHECK (state IN ('QUEUED', 'APPROVED', 'REJECTED'))
);

CREATE INDEX IF NOT EXISTS idx_ts_queue_state ON ts_publish_queue (state, created_at);
CREATE INDEX IF NOT EXISTS idx_ts_queue_site ON ts_publish_queue (site_id, created_at DESC);

-- Quarterly billing cycle (additive; MONTHLY/YEARLY already exist)
ALTER TABLE subscription_plans
    ADD COLUMN IF NOT EXISTS price_quarterly NUMERIC(10,2) NOT NULL DEFAULT 0.00;

COMMIT;

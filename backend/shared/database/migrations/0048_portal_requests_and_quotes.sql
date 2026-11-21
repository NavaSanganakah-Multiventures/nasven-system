-- ==============================================================================
-- NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
-- Migration 0048: Client Portal — Requests & Quotes (P2)
-- A client asks for something new; we quote; acceptance locks the price.
-- Rule 04 (additive only), Rule 10 (org_id + B-Tree), Rule 16
-- ==============================================================================

BEGIN;

CREATE TABLE IF NOT EXISTS portal_requests (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    org_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    project_id UUID REFERENCES portal_projects(id) ON DELETE SET NULL,
    requested_by UUID REFERENCES users(id) ON DELETE SET NULL,
    title VARCHAR(200) NOT NULL,
    description TEXT,
    category VARCHAR(30) NOT NULL DEFAULT 'NEW_FEATURE', -- 'NEW_FEATURE'|'CHANGE'|'ADDON'|'SUPPORT'
    priority VARCHAR(20) NOT NULL DEFAULT 'NORMAL',      -- 'LOW'|'NORMAL'|'HIGH'
    status VARCHAR(20) NOT NULL DEFAULT 'OPEN',          -- 'OPEN'|'QUOTED'|'ACCEPTED'|'DECLINED'|'IN_PROGRESS'|'DELIVERED'
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_portal_requests_org_status
    ON portal_requests (org_id, status, created_at DESC);

CREATE TABLE IF NOT EXISTS portal_quotes (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    org_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    request_id UUID NOT NULL REFERENCES portal_requests(id) ON DELETE CASCADE,
    amount_paise BIGINT NOT NULL CHECK (amount_paise >= 0), -- money in paise, never a float
    gst_percent NUMERIC(5,2) NOT NULL DEFAULT 18.00,
    valid_until DATE,
    terms TEXT,
    status VARCHAR(20) NOT NULL DEFAULT 'SENT', -- 'SENT'|'ACCEPTED'|'DECLINED'|'EXPIRED'
    created_by UUID REFERENCES users(id) ON DELETE SET NULL,
    accepted_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_portal_quotes_org_request
    ON portal_quotes (org_id, request_id, created_at DESC);

COMMIT;

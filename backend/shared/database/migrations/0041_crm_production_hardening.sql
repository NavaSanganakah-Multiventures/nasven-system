-- ==============================================================================
-- NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
-- Migration 0041: CRM Production Hardening & Interaction Timeline
-- Multi-Tenant Contacts Assignment, Lead Source & Activity Logs
-- ==============================================================================

BEGIN;

-- 1. Add additive columns to crm_contacts (Rule 04 §6: Non-breaking additive migration)
ALTER TABLE crm_contacts
    ADD COLUMN IF NOT EXISTS assigned_to UUID REFERENCES users(id) ON DELETE SET NULL,
    ADD COLUMN IF NOT EXISTS lead_source VARCHAR(100) NOT NULL DEFAULT 'DIRECT';

-- 2. Performance Composite B-Tree Indexes for Lead Filtering & Counselor Assignment
CREATE INDEX IF NOT EXISTS idx_crm_contacts_org_assigned
    ON crm_contacts (org_id, assigned_to);

CREATE INDEX IF NOT EXISTS idx_crm_contacts_org_status
    ON crm_contacts (org_id, lead_status);

CREATE INDEX IF NOT EXISTS idx_crm_contacts_org_source
    ON crm_contacts (org_id, lead_source);

-- 3. Dedicated Activity Timeline Table for CRM Contacts & Deals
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

-- 4. High-Performance Composite B-Tree Indexes for Activity Timeline
CREATE INDEX IF NOT EXISTS idx_crm_activities_org_contact
    ON crm_activities (org_id, contact_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_crm_activities_org_deal
    ON crm_activities (org_id, deal_id, created_at DESC);

COMMIT;

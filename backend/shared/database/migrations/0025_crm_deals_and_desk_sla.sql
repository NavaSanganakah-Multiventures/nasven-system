-- ==============================================================================
-- NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
-- Migration 0025: CRM Deals Pipeline & Desk SLA Escalation Architecture
-- High-Performance Composite B-Tree Indexes & Support Communication Engine
-- ==============================================================================

-- 1. Ensure crm_deals table exists with multi-tenancy and audit fields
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

-- 2. Add additive columns to crm_deals if table already existed
ALTER TABLE crm_deals
    ADD COLUMN IF NOT EXISTS notes TEXT,
    ADD COLUMN IF NOT EXISTS custom_fields JSONB NOT NULL DEFAULT '{}'::jsonb;

-- 3. Composite B-Tree Indexes for CRM Deals Multi-Tenancy & Stage Velocity
CREATE INDEX IF NOT EXISTS idx_crm_deals_org_created
    ON crm_deals (org_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_crm_deals_org_stage
    ON crm_deals (org_id, pipeline_stage);

CREATE INDEX IF NOT EXISTS idx_crm_deals_contact
    ON crm_deals (org_id, contact_id);

-- 4. Add non-breaking SLA Escalation columns to desk_tickets
ALTER TABLE desk_tickets
    ADD COLUMN IF NOT EXISTS description TEXT,
    ADD COLUMN IF NOT EXISTS sla_due_at TIMESTAMPTZ,
    ADD COLUMN IF NOT EXISTS is_escalated BOOLEAN NOT NULL DEFAULT FALSE,
    ADD COLUMN IF NOT EXISTS resolved_at TIMESTAMPTZ;

-- 5. Create desk_ticket_messages table for Support Audit & Conversations
CREATE TABLE IF NOT EXISTS desk_ticket_messages (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    org_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    ticket_id UUID NOT NULL REFERENCES desk_tickets(id) ON DELETE CASCADE,
    sender_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    message TEXT NOT NULL,
    is_internal BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- 6. High-Performance Composite Indexes for Desk Messages
CREATE INDEX IF NOT EXISTS idx_desk_messages_ticket
    ON desk_ticket_messages (org_id, ticket_id, created_at ASC);


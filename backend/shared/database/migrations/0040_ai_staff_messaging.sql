-- ==============================================================================
-- Migration: 0040_ai_staff_messaging.sql
-- Description: AI Staff Phase 1, slice 2 — outbound messaging guardrails
--   * messaging_opt_outs   : a parent who said stop is never messaged again
--   * messaging_consents   : DPDP proof of consent per purpose
--   * message_dispatch_log : one row per send attempt, with a per-day dedupe key
--   * Additive, atomic, org-scoped (Rule 04 / Rule 09 / Rule 14 §6)
-- ==============================================================================

BEGIN;

CREATE TABLE IF NOT EXISTS messaging_opt_outs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    org_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    phone VARCHAR(30) NOT NULL,
    channel VARCHAR(16) NOT NULL DEFAULT 'ALL', -- WHATSAPP | ALL
    reason VARCHAR(255),
    created_by UUID,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT uq_messaging_opt_out UNIQUE (org_id, phone, channel)
);

CREATE INDEX IF NOT EXISTS idx_messaging_opt_outs_org_phone
    ON messaging_opt_outs (org_id, phone);

CREATE TABLE IF NOT EXISTS messaging_consents (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    org_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    phone VARCHAR(30) NOT NULL,
    purpose VARCHAR(40) NOT NULL, -- ABSENCE_ALERT | FEE_REMINDER | MARKETING
    granted BOOLEAN NOT NULL DEFAULT TRUE,
    source VARCHAR(40) NOT NULL DEFAULT 'ADMISSION_FORM',
    granted_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    revoked_at TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS idx_messaging_consents_org_phone
    ON messaging_consents (org_id, phone, purpose);

CREATE TABLE IF NOT EXISTS message_dispatch_log (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    org_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    action_id UUID REFERENCES agent_actions(action_id) ON DELETE SET NULL,
    channel VARCHAR(16) NOT NULL, -- WHATSAPP
    recipient VARCHAR(30) NOT NULL,
    template_key VARCHAR(60) NOT NULL,
    status VARCHAR(16) NOT NULL, -- SENT | SIMULATED | SKIPPED | FAILED
    reason VARCHAR(160),
    provider_ref VARCHAR(120),
    sent_on DATE NOT NULL DEFAULT CURRENT_DATE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_message_dispatch_org
    ON message_dispatch_log (org_id, created_at DESC);

-- One message per action, recipient and template per day. This is the dedupe
-- key: a retried run cannot message the same parent twice.
CREATE UNIQUE INDEX IF NOT EXISTS uq_message_dispatch_once_per_day
    ON message_dispatch_log (org_id, action_id, recipient, template_key, sent_on)
    WHERE action_id IS NOT NULL;

COMMIT;

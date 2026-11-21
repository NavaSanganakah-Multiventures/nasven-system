-- ==============================================================================
-- NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
-- Migration 0050: Client Portal — Quote Payments & Receipts (P4)
-- Records client payment submissions, UTR/reference verification, and receipts.
-- Rule 04 (additive only), Rule 10 (org_id + B-Tree), Rule 16
-- ==============================================================================

BEGIN;

CREATE TABLE IF NOT EXISTS portal_payments (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    org_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    quote_id UUID NOT NULL,
    request_id UUID,
    amount_paise BIGINT NOT NULL CHECK (amount_paise >= 0),
    gst_paise BIGINT NOT NULL DEFAULT 0 CHECK (gst_paise >= 0),
    total_paise BIGINT NOT NULL CHECK (total_paise >= 0),
    currency VARCHAR(10) NOT NULL DEFAULT 'INR',
    payment_method VARCHAR(30) NOT NULL DEFAULT 'BANK_TRANSFER',
    payment_reference VARCHAR(120),
    status VARCHAR(30) NOT NULL DEFAULT 'PENDING_VERIFICATION',
    receipt_number VARCHAR(60) UNIQUE,
    notes TEXT,
    rejection_reason TEXT,
    paid_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    verified_at TIMESTAMPTZ,
    verified_by UUID REFERENCES users(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_portal_payments_org_status
    ON portal_payments (org_id, status, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_portal_payments_quote
    ON portal_payments (quote_id);

CREATE UNIQUE INDEX IF NOT EXISTS uq_portal_payments_quote_verified
    ON portal_payments (org_id, quote_id) WHERE status = 'VERIFIED';

DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'portal_quotes') THEN
        IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'fk_portal_payments_quote') THEN
            ALTER TABLE portal_payments
                ADD CONSTRAINT fk_portal_payments_quote
                FOREIGN KEY (quote_id) REFERENCES portal_quotes(id) ON DELETE CASCADE;
        END IF;
    END IF;
END $$;

CREATE SEQUENCE IF NOT EXISTS portal_receipt_seq START 1;

COMMIT;

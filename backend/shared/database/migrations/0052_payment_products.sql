-- ==============================================================================
-- NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
-- Migration 0052: One-time sellable products (reports, single modules)
-- Rule 04 (additive only), Rule 10 (indexes on lookup columns)
--
-- Plans live in `razorpay_plans` (recurring). This table is for one-time
-- purchases: a single report, a single module, a licence. Price is data, never
-- code — the checkout endpoint reads it from here.
-- ==============================================================================

BEGIN;

CREATE TABLE IF NOT EXISTS payment_products (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    product_code VARCHAR(80) NOT NULL UNIQUE,
    name VARCHAR(160) NOT NULL,
    description TEXT,
    product_kind VARCHAR(40) NOT NULL DEFAULT 'astrology_report',
    amount_paise BIGINT NOT NULL CHECK (amount_paise >= 100),
    currency VARCHAR(10) NOT NULL DEFAULT 'INR',
    status VARCHAR(20) NOT NULL DEFAULT 'ACTIVE' CHECK (status IN ('ACTIVE', 'ARCHIVED')),
    notes JSONB NOT NULL DEFAULT '{}'::jsonb,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_payment_products_kind_status
    ON payment_products (product_kind, status, amount_paise);

COMMIT;

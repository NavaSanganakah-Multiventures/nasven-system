-- ==============================================================================
-- NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
-- Migration 0058: Core Billing Invoices
-- Rule 04 (additive only): new core/Vedic receipt ledger for subscriptions.
-- Rule 20 (OPC GST compliance): subscription receipts must survive the D4
-- retirement of books_invoices, so they are stored here from now on.
-- ==============================================================================

CREATE TABLE IF NOT EXISTS billing_invoices (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    org_id UUID NOT NULL REFERENCES organizations(id) ON DELETE RESTRICT,
    invoice_number VARCHAR(80) NOT NULL,
    customer_name VARCHAR(150) NOT NULL,
    customer_email VARCHAR(150),
    subtotal_amount NUMERIC(14, 2) NOT NULL DEFAULT 0.00,
    tax_amount NUMERIC(14, 2) NOT NULL DEFAULT 0.00,
    total_amount NUMERIC(14, 2) NOT NULL DEFAULT 0.00,
    paid_amount NUMERIC(14, 2) NOT NULL DEFAULT 0.00,
    currency VARCHAR(10) NOT NULL DEFAULT 'INR',
    status VARCHAR(30) NOT NULL DEFAULT 'DRAFT',
    line_items JSONB NOT NULL DEFAULT '[]'::jsonb,
    source_module VARCHAR(50) NOT NULL DEFAULT 'subscriptions',
    source_ref_id VARCHAR(100),
    payment_method VARCHAR(50),
    paid_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT uq_billing_invoice_org_no UNIQUE (org_id, invoice_number)
);

CREATE INDEX IF NOT EXISTS idx_billing_invoices_org_created
    ON billing_invoices (org_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_billing_invoices_org_status
    ON billing_invoices (org_id, status, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_billing_invoices_source
    ON billing_invoices (org_id, source_module, source_ref_id);

-- Preserve historical subscription receipts that were written to books_invoices.
-- Idempotent: re-running never duplicates an (org_id, invoice_number) pair.
INSERT INTO billing_invoices (
    org_id, invoice_number, customer_name, customer_email,
    subtotal_amount, tax_amount, total_amount, paid_amount, currency,
    status, line_items, source_module, source_ref_id, payment_method, paid_at,
    created_at, updated_at
)
SELECT
    bi.org_id,
    bi.invoice_number,
    bi.customer_name,
    bi.customer_email,
    bi.subtotal_amount,
    bi.tax_amount,
    bi.total_amount,
    bi.paid_amount,
    'INR',
    bi.status,
    bi.line_items,
    COALESCE(bi.source_module, 'subscriptions'),
    bi.source_ref_id,
    bi.payment_method,
    bi.paid_at,
    bi.created_at,
    COALESCE(bi.updated_at, bi.created_at)
FROM books_invoices bi
WHERE bi.source_module = 'subscriptions'
ON CONFLICT (org_id, invoice_number) DO NOTHING;

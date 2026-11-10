-- =============================================================================
-- NASVEN BOOKS — MIGRATION 0042
-- Phase 2: vendor payments, purchase register and e-invoice / e-way bill audit
-- NavaSanganakah Multiventures (OPC) Pvt Ltd | Brand: NASVEN
-- -----------------------------------------------------------------------------
-- 0041 created books_vendors, books_purchase_bills and books_expenses.
-- This migration adds what those tables need to become a working payables loop:
--   * vendor payments, so a bill can be settled and the ledger reversed
--   * an audit trail for every IRP (e-invoice) and e-way bill attempt
--   * indexes the purchase register and ITC summary need
--
-- Nothing here drops or rewrites an existing column.
-- =============================================================================

BEGIN;

-- -----------------------------------------------------------------------------
-- 1. VENDOR PAYMENTS — Dr Accounts Payable / Cr Bank or Cash
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS books_vendor_payments (
    id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    org_id            UUID NOT NULL REFERENCES organizations(id) ON DELETE RESTRICT,
    vendor_id         UUID REFERENCES books_vendors(id) ON DELETE SET NULL,
    purchase_bill_id  UUID REFERENCES books_purchase_bills(id) ON DELETE SET NULL,
    amount            NUMERIC(16,2) NOT NULL,
    payment_method    VARCHAR(50) NOT NULL DEFAULT 'NEFT',
    transaction_reference VARCHAR(120),
    paid_at           TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    notes             VARCHAR(300),
    journal_entry_id  UUID REFERENCES books_journal_entries(id) ON DELETE SET NULL,
    created_at        TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT ck_vendor_payment_positive CHECK (amount > 0)
);

CREATE INDEX IF NOT EXISTS idx_vendor_payments_org_date
    ON books_vendor_payments (org_id, paid_at DESC);
CREATE INDEX IF NOT EXISTS idx_vendor_payments_bill
    ON books_vendor_payments (org_id, purchase_bill_id);

-- -----------------------------------------------------------------------------
-- 2. E-INVOICE / E-WAY BILL AUDIT TRAIL
--    Every push to the IRP (or the e-way bill portal) is recorded, successful
--    or not, so a failed submission can be retried without guessing.
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS books_einvoice_logs (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    org_id          UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    invoice_id      UUID REFERENCES books_invoices(id) ON DELETE CASCADE,
    document_type   VARCHAR(20) NOT NULL DEFAULT 'INVOICE',  -- INVOICE | CREDIT_NOTE | EWAY
    provider        VARCHAR(40) NOT NULL DEFAULT 'NONE',     -- GSP partner identifier
    status          VARCHAR(20) NOT NULL DEFAULT 'PENDING',  -- PENDING|SUCCESS|FAILED|MANUAL
    request_payload JSONB NOT NULL DEFAULT '{}'::jsonb,
    response_payload JSONB NOT NULL DEFAULT '{}'::jsonb,
    irn             VARCHAR(80),
    ack_no          VARCHAR(40),
    ack_date        TIMESTAMPTZ,
    error_code      VARCHAR(60),
    error_message   VARCHAR(500),
    attempts        SMALLINT NOT NULL DEFAULT 1,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at      TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_einvoice_logs_org_created
    ON books_einvoice_logs (org_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_einvoice_logs_invoice
    ON books_einvoice_logs (org_id, invoice_id);

-- -----------------------------------------------------------------------------
-- 3. PAYABLES LOOP COLUMNS
-- -----------------------------------------------------------------------------
ALTER TABLE books_purchase_bills
    ADD COLUMN IF NOT EXISTS place_of_supply  VARCHAR(3),
    ADD COLUMN IF NOT EXISTS is_reverse_charge BOOLEAN NOT NULL DEFAULT FALSE,
    ADD COLUMN IF NOT EXISTS itc_eligible     BOOLEAN NOT NULL DEFAULT TRUE,
    ADD COLUMN IF NOT EXISTS is_deleted       BOOLEAN NOT NULL DEFAULT FALSE,
    ADD COLUMN IF NOT EXISTS deleted_at       TIMESTAMPTZ;

CREATE INDEX IF NOT EXISTS idx_purchase_bills_status
    ON books_purchase_bills (org_id, status, bill_date DESC);
CREATE INDEX IF NOT EXISTS idx_purchase_bills_vendor
    ON books_purchase_bills (org_id, vendor_id);

ALTER TABLE books_expenses
    ADD COLUMN IF NOT EXISTS is_deleted BOOLEAN NOT NULL DEFAULT FALSE;

CREATE INDEX IF NOT EXISTS idx_books_expenses_category
    ON books_expenses (org_id, category, expense_date DESC);

-- -----------------------------------------------------------------------------
-- 4. PURCHASE REGISTER VIEW (read-only convenience, no logic)
-- -----------------------------------------------------------------------------
CREATE OR REPLACE VIEW books_purchase_register AS
SELECT
    pb.org_id,
    pb.id,
    pb.bill_number,
    pb.bill_date,
    pb.vendor_name,
    pb.vendor_gstin,
    pb.taxable_amount,
    pb.cgst_amount,
    pb.sgst_amount,
    pb.igst_amount,
    pb.total_amount,
    pb.paid_amount,
    pb.status,
    pb.itc_eligible,
    pb.journal_entry_id
FROM books_purchase_bills pb
WHERE pb.is_deleted = FALSE;

COMMIT;

-- =============================================================================
-- VERIFICATION QUERIES — expect zero rows
-- =============================================================================
-- 1. Every purchase bill that has a journal entry must balance:
--    SELECT e.id FROM books_journal_entries e
--      JOIN books_journal_lines l ON l.entry_id = e.id
--     GROUP BY e.id HAVING SUM(l.debit) <> SUM(l.credit);
--
-- 2. No paid amount may exceed the bill total:
--    SELECT id FROM books_purchase_bills WHERE paid_amount > total_amount;
-- =============================================================================

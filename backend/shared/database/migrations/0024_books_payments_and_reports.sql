-- ============================================================================
-- NASVEN Sovereign Migration 0024: Books Payments & Multi-Tenant Finance Ledger
-- Authoritative Schema Extension for Invoice Receipts, Settlements & GST Audit
-- NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
-- ============================================================================

-- 1. Add non-breaking additive payment tracking columns to books_invoices
ALTER TABLE books_invoices
    ADD COLUMN IF NOT EXISTS paid_amount NUMERIC(14, 2) NOT NULL DEFAULT 0.00;

-- 2. Backfill paid_amount for historical PAID invoices
UPDATE books_invoices
SET paid_amount = (total_amount + tax_amount)
WHERE status = 'PAID' AND paid_amount = 0.00;

-- 3. Enhance existing books_payments table with receipt and notes metadata
ALTER TABLE books_payments
    ADD COLUMN IF NOT EXISTS receipt_number VARCHAR(80),
    ADD COLUMN IF NOT EXISTS notes TEXT;

-- 4. High-Performance B-Tree Composite Indexes for Books Payments
CREATE INDEX IF NOT EXISTS idx_books_payments_org_created
    ON books_payments (org_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_books_payments_invoice
    ON books_payments (org_id, invoice_id);

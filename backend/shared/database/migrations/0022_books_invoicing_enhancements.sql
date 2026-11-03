-- ============================================================================
-- NASVEN Sovereign Migration 0022: Books & GST Invoicing Enhancements
-- Authoritative Schema Extension for Multi-Tenant Finance, Receivables & Settlement
-- NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
-- ============================================================================

-- 1. Add non-breaking additive financial columns to books_invoices
ALTER TABLE books_invoices
    ADD COLUMN IF NOT EXISTS subtotal_amount NUMERIC(14, 2) NOT NULL DEFAULT 0.00,
    ADD COLUMN IF NOT EXISTS customer_gstin VARCHAR(20),
    ADD COLUMN IF NOT EXISTS customer_email VARCHAR(150),
    ADD COLUMN IF NOT EXISTS customer_phone VARCHAR(30),
    ADD COLUMN IF NOT EXISTS billing_address TEXT,
    ADD COLUMN IF NOT EXISTS due_date DATE,
    ADD COLUMN IF NOT EXISTS paid_at TIMESTAMPTZ,
    ADD COLUMN IF NOT EXISTS payment_method VARCHAR(50),
    ADD COLUMN IF NOT EXISTS notes TEXT,
    ADD COLUMN IF NOT EXISTS terms TEXT,
    ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP;

-- 2. Backfill subtotal_amount for any existing rows if subtotal is zero
UPDATE books_invoices
SET subtotal_amount = total_amount
WHERE subtotal_amount = 0.00 AND total_amount > 0.00;

-- 3. Composite B-Tree Indexes for Performance & Scalability
CREATE INDEX IF NOT EXISTS idx_books_invoices_org_status
    ON books_invoices (org_id, status, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_books_invoices_org_customer
    ON books_invoices (org_id, customer_name);

CREATE INDEX IF NOT EXISTS idx_books_invoices_due_date
    ON books_invoices (org_id, due_date)
    WHERE is_deleted = FALSE AND status = 'ISSUED';


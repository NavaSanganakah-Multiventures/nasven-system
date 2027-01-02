-- Per-payment report units (additive only; P0b).
-- One paid Razorpay order or Zoho session entitles the buyer to a fixed number of
-- Deep Report PDFs (entitlement_units_total, from payment_products.notes
-- report_units, default 2). createReportJob consumes one unit per job in the same
-- transaction as the system_jobs INSERT. Only rows with product_ref
-- 'astro_deep_report' are ever consumed; other rows ignore these columns.
--
-- Backfill rule: existing PAID rows get total = 2 and used = 0 (the column
-- defaults). Past jobs cannot be tied to a payment (system_jobs never recorded
-- which order paid), so counting them would be a guess. Granting the full
-- entitlement to historic payments is the only honest choice, and it is never
-- more than the founder's "one payment = 2 reports" rule.
-- refunded_at marks a revoked payment; a row with refunded_at set is never consumed.
-- entitlement_returned_at on system_jobs is the idempotent marker for giving a
-- unit back when a job ends FAILED (one return per job).
ALTER TABLE razorpay_orders ADD COLUMN IF NOT EXISTS entitlement_units_total INTEGER NOT NULL DEFAULT 2;
ALTER TABLE razorpay_orders ADD COLUMN IF NOT EXISTS entitlement_units_used INTEGER NOT NULL DEFAULT 0;
ALTER TABLE razorpay_orders ADD COLUMN IF NOT EXISTS refunded_at TIMESTAMPTZ;
ALTER TABLE zoho_payment_sessions ADD COLUMN IF NOT EXISTS entitlement_units_total INTEGER NOT NULL DEFAULT 2;
ALTER TABLE zoho_payment_sessions ADD COLUMN IF NOT EXISTS entitlement_units_used INTEGER NOT NULL DEFAULT 0;
ALTER TABLE zoho_payment_sessions ADD COLUMN IF NOT EXISTS refunded_at TIMESTAMPTZ;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'razorpay_orders_units_chk') THEN
    ALTER TABLE razorpay_orders ADD CONSTRAINT razorpay_orders_units_chk
      CHECK (entitlement_units_used >= 0 AND entitlement_units_used <= entitlement_units_total);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'zoho_payment_sessions_units_chk') THEN
    ALTER TABLE zoho_payment_sessions ADD CONSTRAINT zoho_payment_sessions_units_chk
      CHECK (entitlement_units_used >= 0 AND entitlement_units_used <= entitlement_units_total);
  END IF;
END $$;

ALTER TABLE system_jobs ADD COLUMN IF NOT EXISTS entitlement_source VARCHAR(20);
ALTER TABLE system_jobs ADD COLUMN IF NOT EXISTS entitlement_order_id UUID;
ALTER TABLE system_jobs ADD COLUMN IF NOT EXISTS entitlement_returned_at TIMESTAMPTZ;

CREATE INDEX IF NOT EXISTS idx_razorpay_orders_units_open
    ON razorpay_orders (user_id, product_ref, created_at)
    WHERE status = 'PAID' AND refunded_at IS NULL;
CREATE INDEX IF NOT EXISTS idx_zoho_sessions_units_open
    ON zoho_payment_sessions (user_id, product_ref, created_at)
    WHERE status = 'PAID' AND refunded_at IS NULL;

-- ==============================================================================
-- Migration: 0034_webhook_delivery_retries.sql
-- Description: Webhook delivery retries & attempt telemetry (Rule 09.8)
--   * organization_webhook_logs: attempt, max_attempts, delivery_id, next_retry_at
--   * Index for grouping every attempt of one delivery
--   * Partial index for the pending-retry sweeper (failed, retry scheduled)
--   * Non-breaking additive migration executed atomically inside BEGIN...COMMIT
--   * Legacy rows keep attempt = 1 (their historical single-shot behaviour)
-- ==============================================================================

BEGIN;

-- 1. Attempt telemetry — which try produced this log row, and how many were allowed
ALTER TABLE organization_webhook_logs
  ADD COLUMN IF NOT EXISTS attempt SMALLINT NOT NULL DEFAULT 1;

ALTER TABLE organization_webhook_logs
  ADD COLUMN IF NOT EXISTS max_attempts SMALLINT NOT NULL DEFAULT 3;

-- 2. One delivery id is shared by every attempt of the same envelope, so a
--    receiver (and our own console) can de-duplicate on X-Nasven-Delivery.
ALTER TABLE organization_webhook_logs
  ADD COLUMN IF NOT EXISTS delivery_id UUID;

-- 3. When the dispatcher plans another attempt, it records the due time here.
--    NULL means the delivery is finished (success or permanent failure).
ALTER TABLE organization_webhook_logs
  ADD COLUMN IF NOT EXISTS next_retry_at TIMESTAMPTZ;

-- 4. Composite index: list every attempt of a delivery in order
CREATE INDEX IF NOT EXISTS idx_webhook_logs_delivery
  ON organization_webhook_logs (delivery_id, attempt);

-- 5. Partial index for the retry sweeper: only rows that still owe an attempt
CREATE INDEX IF NOT EXISTS idx_webhook_logs_retry_pending
  ON organization_webhook_logs (next_retry_at)
  WHERE is_success = FALSE AND next_retry_at IS NOT NULL;

COMMIT;

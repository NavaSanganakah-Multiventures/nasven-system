-- ==============================================================================
-- Migration: 0038_ai_staff_org_clock_and_hardening.sql
-- Description: AI Staff — review follow-ups (Rule 04 §6, Rule 14 §2/§6)
--   * org_ai_settings.timezone      : quiet hours + daily cap must follow the
--                                     organization's clock, not the server's UTC
--   * approval_requests.updated_at  : audit of the last state change
--   * policy_runs.source_event_id   : event idempotency (a retried event must not
--                                     produce a second action/approval)
--   * Non-breaking additive migration, atomic
-- ==============================================================================

BEGIN;

ALTER TABLE org_ai_settings
  ADD COLUMN IF NOT EXISTS timezone VARCHAR(64) NOT NULL DEFAULT 'Asia/Kolkata';

ALTER TABLE approval_requests
  ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP;

ALTER TABLE policy_runs
  ADD COLUMN IF NOT EXISTS source_event_id UUID;

CREATE INDEX IF NOT EXISTS idx_policy_runs_source_event
  ON policy_runs (policy_id, source_event_id)
  WHERE source_event_id IS NOT NULL;

COMMIT;

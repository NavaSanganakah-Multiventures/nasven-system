-- Heavy worker claim, lease and fencing (additive only; existing rows stay valid).
-- claim_token is the fencing token handed to one worker attempt. A callback must
-- carry the current token and attempt, so a late or duplicate delivery cannot
-- change a job that was re-claimed, reconciled or completed.
ALTER TABLE system_jobs ADD COLUMN IF NOT EXISTS claim_token TEXT;
ALTER TABLE system_jobs ADD COLUMN IF NOT EXISTS lease_expires_at TIMESTAMPTZ;
ALTER TABLE system_jobs ADD COLUMN IF NOT EXISTS attempt INTEGER NOT NULL DEFAULT 0;
ALTER TABLE system_jobs ADD COLUMN IF NOT EXISTS output_sha256 CHAR(64);
ALTER TABLE system_jobs ADD COLUMN IF NOT EXISTS output_size BIGINT;

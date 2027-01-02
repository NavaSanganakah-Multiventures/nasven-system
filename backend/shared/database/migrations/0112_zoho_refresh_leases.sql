
-- Internal coordination only. One expiring owner per global connector ID.
CREATE TABLE IF NOT EXISTS cowork_zoho_refresh_leases (
    grant_id UUID PRIMARY KEY,
    owner_id UUID NOT NULL,
    expires_at TIMESTAMPTZ NOT NULL
);

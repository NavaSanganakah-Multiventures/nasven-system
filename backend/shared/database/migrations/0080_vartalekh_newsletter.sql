-- ==============================================================================
-- Migration: 0080_vartalekh_newsletter.sql
-- Description: Newsletter subscribers (single opt-in v1; confirmation mail
-- is a later step). Emails are normalized to lowercase by the service so
-- the UNIQUE constraint is the dedupe mechanism. token_hash stores only
-- the SHA-256 of the unsubscribe token — raw tokens never touch the DB.
-- ==============================================================================

CREATE TABLE IF NOT EXISTS vartalekh_newsletter_subscribers (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    email VARCHAR(320) NOT NULL UNIQUE,
    status VARCHAR(20) NOT NULL DEFAULT 'confirmed'
        CHECK (status IN ('pending', 'confirmed', 'unsubscribed')),
    token_hash TEXT,
    source VARCHAR(80),
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_vartalekh_newsletter_status
    ON vartalekh_newsletter_subscribers (status);

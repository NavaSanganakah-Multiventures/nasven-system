-- ==============================================================================
-- Migration: 0082_vartalekh_scheduled.sql
-- Description: Scheduled publishing for VartaLekh posts.
-- Adds scheduled_at; widens the status CHECK with 'Scheduled' (same pattern
-- as 0074). Promotion Scheduled -> Published happens lazily on public reads
-- (see modules/vartalekh/scheduled.ts) — published_at is stamped with the
-- scheduled time, not the promotion time.
-- ==============================================================================

ALTER TABLE vartalekh_posts ADD COLUMN IF NOT EXISTS scheduled_at TIMESTAMPTZ;

ALTER TABLE vartalekh_posts DROP CONSTRAINT IF EXISTS vartalekh_posts_status_check;

ALTER TABLE vartalekh_posts
    ADD CONSTRAINT vartalekh_posts_status_check
    CHECK (status IN ('Draft', 'Pending Review', 'Published', 'Rejected', 'Scheduled'));

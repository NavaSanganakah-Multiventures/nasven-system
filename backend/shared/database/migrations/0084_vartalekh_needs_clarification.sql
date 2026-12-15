-- ==============================================================================
-- Migration: 0084_vartalekh_needs_clarification.sql
-- Description: AI auto-review clarification loop for VartaLekh posts.
-- Widens the status CHECK with 'Needs Clarification' and records the latest
-- AI review verdict/reason/time on posts and on pending versions, so an
-- author sees exactly what to fix and resubmission re-triggers AI review.
-- ==============================================================================

ALTER TABLE vartalekh_posts DROP CONSTRAINT IF EXISTS vartalekh_posts_status_check;

ALTER TABLE vartalekh_posts
    ADD CONSTRAINT vartalekh_posts_status_check
    CHECK (status IN ('Draft', 'Pending Review', 'Published', 'Rejected', 'Scheduled', 'Needs Clarification'));

ALTER TABLE vartalekh_posts ADD COLUMN IF NOT EXISTS ai_review_verdict VARCHAR(20);
ALTER TABLE vartalekh_posts ADD COLUMN IF NOT EXISTS ai_review_reason TEXT;
ALTER TABLE vartalekh_posts ADD COLUMN IF NOT EXISTS ai_reviewed_at TIMESTAMPTZ;

ALTER TABLE vartalekh_post_pending_versions ADD COLUMN IF NOT EXISTS ai_review_verdict VARCHAR(20);
ALTER TABLE vartalekh_post_pending_versions ADD COLUMN IF NOT EXISTS ai_review_reason TEXT;

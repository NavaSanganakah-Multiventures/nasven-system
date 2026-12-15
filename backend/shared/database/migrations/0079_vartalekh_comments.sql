-- ==============================================================================
-- Migration: 0079_vartalekh_comments.sql
-- Description: Moderated comments on VartaLekh posts. New comments start
-- 'pending' unless the commenter is the post author or a superadmin
-- (auto-approved in service). Public reads only ever expose 'approved'.
-- ==============================================================================

CREATE TABLE IF NOT EXISTS vartalekh_comments (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    post_id UUID NOT NULL REFERENCES vartalekh_posts(id) ON DELETE CASCADE,
    author_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    parent_id UUID REFERENCES vartalekh_comments(id) ON DELETE CASCADE,
    body TEXT NOT NULL CHECK (char_length(body) BETWEEN 1 AND 4000),
    status VARCHAR(20) NOT NULL DEFAULT 'pending'
        CHECK (status IN ('pending', 'approved', 'rejected')),
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_vartalekh_comments_post_status_created
    ON vartalekh_comments (post_id, status, created_at);

CREATE INDEX IF NOT EXISTS idx_vartalekh_comments_status_created
    ON vartalekh_comments (status, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_vartalekh_comments_parent
    ON vartalekh_comments (parent_id);

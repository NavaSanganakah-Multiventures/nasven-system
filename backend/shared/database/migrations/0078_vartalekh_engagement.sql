-- ==============================================================================
-- Migration: 0078_vartalekh_engagement.sql
-- Description: Reading engagement for VartaLekh — view counter column,
-- like reactions, bookmarks and author follows. All additive; counts are
-- derived from these tables/column at read time (no denormalized counters
-- to drift, except view_count which is incremented atomically).
-- ==============================================================================

ALTER TABLE vartalekh_posts ADD COLUMN IF NOT EXISTS view_count BIGINT NOT NULL DEFAULT 0;

CREATE TABLE IF NOT EXISTS vartalekh_post_reactions (
    post_id UUID NOT NULL REFERENCES vartalekh_posts(id) ON DELETE CASCADE,
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    kind VARCHAR(20) NOT NULL DEFAULT 'like',
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (post_id, user_id, kind)
);

CREATE INDEX IF NOT EXISTS idx_vartalekh_reactions_post_kind
    ON vartalekh_post_reactions (post_id, kind);

CREATE TABLE IF NOT EXISTS vartalekh_post_bookmarks (
    post_id UUID NOT NULL REFERENCES vartalekh_posts(id) ON DELETE CASCADE,
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (post_id, user_id)
);

CREATE INDEX IF NOT EXISTS idx_vartalekh_bookmarks_user_created
    ON vartalekh_post_bookmarks (user_id, created_at DESC);

CREATE TABLE IF NOT EXISTS vartalekh_author_follows (
    follower_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    followee_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (follower_id, followee_id),
    CONSTRAINT chk_vartalekh_follow_not_self CHECK (follower_id <> followee_id)
);

CREATE INDEX IF NOT EXISTS idx_vartalekh_follows_followee
    ON vartalekh_author_follows (followee_id);

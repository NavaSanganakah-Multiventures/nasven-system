-- ==============================================================================
-- Migration: 0083_vartalekh_tags.sql
-- Description: Free-form post tags (slug-unique) with a join table.
-- Tag sync replaces a post's tag set wholesale on create/update when the
-- client sends `tags` (service: tags.service.ts).
-- ==============================================================================

CREATE TABLE IF NOT EXISTS vartalekh_tags (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    slug VARCHAR(120) NOT NULL UNIQUE,
    name VARCHAR(60) NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS vartalekh_post_tags (
    post_id UUID NOT NULL REFERENCES vartalekh_posts(id) ON DELETE CASCADE,
    tag_id UUID NOT NULL REFERENCES vartalekh_tags(id) ON DELETE CASCADE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (post_id, tag_id)
);

CREATE INDEX IF NOT EXISTS idx_vartalekh_post_tags_tag
    ON vartalekh_post_tags (tag_id);

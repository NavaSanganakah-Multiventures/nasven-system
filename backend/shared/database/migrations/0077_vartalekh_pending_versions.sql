-- ==============================================================================
-- Migration: 0077_vartalekh_pending_versions.sql
-- Description: Published-post edit re-review queue (audit P0-1).
-- When a regular author edits a live Published post, the new content is
-- captured here instead of overwriting the live row; a superadmin approves
-- (swap live) or rejects (discard) via PUT /dashboard/posts/:id/review.
-- Public reads keep serving vartalekh_posts (the live version) untouched.
-- ==============================================================================

CREATE TABLE IF NOT EXISTS vartalekh_post_pending_versions (
    post_id UUID PRIMARY KEY REFERENCES vartalekh_posts(id) ON DELETE CASCADE,
    title TEXT NOT NULL,
    content TEXT NOT NULL,
    excerpt TEXT,
    cover_image_url TEXT,
    slug TEXT NOT NULL,
    tags TEXT,
    edited_by UUID REFERENCES users(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

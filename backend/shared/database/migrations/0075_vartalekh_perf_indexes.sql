-- ==============================================================================
-- Migration 0075: VartaLekh performance indexes + full-text search vector
--
-- Phase 1 perf pass (see backend/services/core-api/src/modules/vartalekh/):
--  * search_vec — English-dictionary full-text vector over title+excerpt+
--    content. The public list search does a substring match on title and a
--    plainto_tsquery match on search_vec, so body search stays on an index
--    instead of scanning the whole content column.
--  * pg_trgm GIN indexes on (title) and (content) — substring ILIKE/LIKE
--    searches ("hello world" inside a long article) hit an index instead of
--    a sequencial scan of every published post.
--  * idx_vartalekh_posts_public_list — mirrors the public list ORDER BY
--    (published_at DESC NULLS LAST, updated_at DESC) filtered by
--    status/visibility, so the homepage/blog list is an index scan.
--
-- Forward-only and additive (Rule 04): new column is generated, indexes are
-- CREATE INDEX IF NOT EXISTS. No BEGIN/COMMIT (the runner owns the
-- transaction). Safe to re-run.
-- ==============================================================================

CREATE EXTENSION IF NOT EXISTS pg_trgm;

-- Generated full-text vector: maintained automatically on every write, so
-- no trigger/backfill job is needed and it can never drift out of sync.
ALTER TABLE vartalekh_posts
    ADD COLUMN IF NOT EXISTS search_vec tsvector
    GENERATED ALWAYS AS (
        setweight(to_tsvector('simple', coalesce(title, '')), 'A') ||
        setweight(to_tsvector('simple', coalesce(excerpt, '')), 'B') ||
        setweight(to_tsvector('simple', coalesce(content, '')), 'C')
    ) STORED;

CREATE INDEX IF NOT EXISTS idx_vartalekh_posts_search_vec
    ON vartalekh_posts USING GIN (search_vec);

-- Trigram substring indexes: serve the LIKE/ILIKE '%...%' body/title search
-- on the public list (and keep it off the heap scan as the blog grows).
CREATE INDEX IF NOT EXISTS idx_vartalekh_posts_title_trgm
    ON vartalekh_posts USING GIN (title gin_trgm_ops);

CREATE INDEX IF NOT EXISTS idx_vartalekh_posts_content_trgm
    ON vartalekh_posts USING GIN (content gin_trgm_ops);

-- Public list ordering: WHERE status='Published' AND visibility='public'
-- ORDER BY published_at DESC NULLS LAST, updated_at DESC.
CREATE INDEX IF NOT EXISTS idx_vartalekh_posts_public_list
    ON vartalekh_posts (status, visibility, published_at DESC NULLS LAST, updated_at DESC);

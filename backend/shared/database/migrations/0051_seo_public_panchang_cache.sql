-- ==============================================================================
-- NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
-- Migration 0051: Public SEO panchang cache
--
-- Why: the public site (Rule 19) needs dated panchang pages rendered from the
-- real engine. Calling the metered astrology API on every render would burn the
-- free quota (dashboard 100 / api 50) and add latency to every page view. This
-- table stores one computed payload per (date, location) so a page reads a row
-- instead of running an ephemeris calculation on every request.
--
-- Rule 04 (additive only), Rule 10 (indexes), Rule 12 (status labels).
--
-- NOTE ON org_id: this is a public reference cache, not tenant data. Rule 10
-- applies to operational tenant tables; a panchang row belongs to nobody, so it
-- deliberately carries no org_id (same reasoning as public_inquiries in 0046).
-- ==============================================================================

BEGIN;

CREATE TABLE IF NOT EXISTS seo_panchang_cache (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    cache_date DATE NOT NULL,
    lat_key NUMERIC(6,2) NOT NULL,
    lon_key NUMERIC(6,2) NOT NULL,
    tz NUMERIC(4,2) NOT NULL,
    city_slug TEXT,
    payload JSONB NOT NULL,
    engine_version TEXT NOT NULL DEFAULT 'panchang-v1',
    computed_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    CONSTRAINT seo_panchang_cache_key UNIQUE (cache_date, lat_key, lon_key, tz)
);

-- Dated pages are read one row at a time; this index also serves the sitemap
-- generator, which walks a date range.
CREATE INDEX IF NOT EXISTS idx_seo_panchang_cache_date
    ON seo_panchang_cache (cache_date DESC);

-- City landing pages read by slug.
CREATE INDEX IF NOT EXISTS idx_seo_panchang_cache_city
    ON seo_panchang_cache (city_slug, cache_date DESC)
    WHERE city_slug IS NOT NULL;

COMMENT ON TABLE seo_panchang_cache IS
    'Rule 19 §1/§4: one computed panchang payload per (date, lat, lon, tz). Read by the public site; never edited by hand.';
COMMENT ON COLUMN seo_panchang_cache.engine_version IS
    'Bump when the panchang engine changes, so stale rows can be recomputed.';

COMMIT;

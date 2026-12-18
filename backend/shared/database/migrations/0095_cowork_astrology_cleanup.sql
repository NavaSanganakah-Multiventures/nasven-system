-- =============================================================================
-- Migration: 0095_cowork_astrology_cleanup.sql
-- Description: Remove legacy system astrology skills from the Cowork registry.
--   Cowork is its own workspace product (frontend/DESIGN.md §4C); system
--   skills for jyotish/jyotish-engine must never be seeded or listed.
--   0089 is left immutable (already applied checksum), so cleanup is forward.
-- =============================================================================

DELETE FROM cowork_skills
WHERE source = 'system'
  AND name IN ('समग्र ज्योतिष विश्लेषण पद्धति', 'ज्योतिष गणना इंजन');

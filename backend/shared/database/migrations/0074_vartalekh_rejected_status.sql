-- ==============================================================================
-- NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
-- Migration 0074: VartaLekh 'Rejected' post status
--
-- The admin dashboard workflow needs a first-class 'Rejected' status
-- (Pending Review -> Rejected -> author resubmits to Pending Review).
-- Migration 0073 is untouched (fresh/unapplied file aside, its CHECK was
-- defined inline, so PostgreSQL auto-named it
-- vartalekh_posts_status_check): drop that constraint and re-add the
-- widened one. Forward-only; safe to re-run (DROP ... IF EXISTS, then ADD).
-- ==============================================================================

ALTER TABLE vartalekh_posts DROP CONSTRAINT IF EXISTS vartalekh_posts_status_check;

ALTER TABLE vartalekh_posts
    ADD CONSTRAINT vartalekh_posts_status_check
    CHECK (status IN ('Draft', 'Pending Review', 'Published', 'Rejected'));

-- ==============================================================================
-- NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
-- Migration 0071: Asterisk call fields (telephony bridge)
--
-- Rule 04 (additive only): new nullable columns only.
-- Rule 10: every new table would need org_id - no new tables here.
--
-- call_status drives the "कॉल शुरू करें" button and the in-app status:
--   NONE -> RINGING -> IN_PROGRESS -> COMPLETED | FAILED | MISSED
-- ==============================================================================

ALTER TABLE astrology_appointments
    ADD COLUMN IF NOT EXISTS call_status VARCHAR(20) NOT NULL DEFAULT 'NONE'
        CHECK (call_status IN ('NONE', 'RINGING', 'IN_PROGRESS', 'COMPLETED', 'FAILED', 'MISSED')),
    ADD COLUMN IF NOT EXISTS call_room VARCHAR(80),
    ADD COLUMN IF NOT EXISTS call_started_at TIMESTAMPTZ,
    ADD COLUMN IF NOT EXISTS call_ended_at TIMESTAMPTZ,
    ADD COLUMN IF NOT EXISTS call_duration_seconds INTEGER,
    ADD COLUMN IF NOT EXISTS call_channel_ids JSONB,
    ADD COLUMN IF NOT EXISTS recording_url TEXT;

-- The astrologer's SIP extension on the PBX (1001, 1002, ...).
ALTER TABLE astrologers
    ADD COLUMN IF NOT EXISTS sip_extension VARCHAR(20);

CREATE UNIQUE INDEX IF NOT EXISTS uq_astrologers_org_sip_extension
    ON astrologers (org_id, sip_extension)
    WHERE sip_extension IS NOT NULL;

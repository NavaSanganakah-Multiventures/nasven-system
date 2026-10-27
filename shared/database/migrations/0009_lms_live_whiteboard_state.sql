-- ==============================================================================
-- NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
-- Migration 0009: LMS Live Vedika Whiteboard State & Real-Time Sync
-- Support for LiveKit Room Tokens, Real-Time Vector Whiteboard & Drawing Permissions
-- ==============================================================================

-- 1. Add whiteboard state and updated timestamp to lms_live_sessions
ALTER TABLE lms_live_sessions 
ADD COLUMN IF NOT EXISTS whiteboard_state JSONB DEFAULT '{"elements":[],"isLocked":true,"version":1}'::jsonb;

ALTER TABLE lms_live_sessions 
ADD COLUMN IF NOT EXISTS whiteboard_updated_at TIMESTAMPTZ;

-- 2. Add student drawing permission to lms_live_attendees
ALTER TABLE lms_live_attendees 
ADD COLUMN IF NOT EXISTS can_draw BOOLEAN DEFAULT false;

-- 3. Composite index for active live sessions with whiteboard
CREATE INDEX IF NOT EXISTS idx_live_sessions_active_room ON lms_live_sessions(org_id, status, webrtc_room_id);

-- =============================================================================
-- Migration: 0092_cowork_agents_system_unique.sql
-- Description: Prevent duplicate starter agents when two first-visit
--   requests race the seeding in listAgents. Partial unique index on
--   (user_id, name) for system-seeded agents only; user-created agents
--   (source='ui') are unaffected.
-- =============================================================================

CREATE UNIQUE INDEX IF NOT EXISTS uq_cowork_agents_system_name
    ON cowork_agents(user_id, name)
    WHERE source = 'system';

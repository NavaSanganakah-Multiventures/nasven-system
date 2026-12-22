-- =============================================================================
-- Migration: 0108_cowork_ai_providers_local_ai.sql
-- Description: Allow self-hosted Vishtuti provider ('local_ai') in
--   cowork_ai_providers.provider CHECK constraint. Application code
--   (cowork-ai.ts, AiProvidersPanel.tsx) already exposes 'local_ai',
--   so saving it previously failed with PostgreSQL error 23514.
-- =============================================================================

ALTER TABLE cowork_ai_providers
    DROP CONSTRAINT IF EXISTS cowork_ai_providers_provider_check;

ALTER TABLE cowork_ai_providers
    ADD CONSTRAINT cowork_ai_providers_provider_check
    CHECK (provider IN (
        'sarvam', 'vertex', 'oracle', 'groq',
        'opencode', 'gemini', 'local_ai'
    ));

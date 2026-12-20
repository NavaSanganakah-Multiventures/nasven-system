-- =============================================================================
-- Migration: 0103_cowork_usage_connector_org_saved.sql
-- Description: Extend the cowork usage ledger with the connector_org_saved
--   event (Zoho Books organization_id persisted from the Connectors card).
-- =============================================================================

ALTER TABLE cowork_usage_events DROP CONSTRAINT IF EXISTS cowork_usage_events_event_type_check;
ALTER TABLE cowork_usage_events ADD CONSTRAINT cowork_usage_events_event_type_check
    CHECK (event_type IN (
        'conversation_created', 'conversation_deleted',
        'message_sent', 'message_streamed', 'run_failed',
        'schedule_fired', 'schedule_run_now',
        'agent_created', 'skill_created', 'skill_toggled',
        'connector_connected', 'connector_disconnected', 'connector_org_saved', 'invoice_listed',
        'ai_provider_saved', 'ai_provider_deleted', 'ai_provider_tested',
        'integration_tested', 'document_attached'
    ));

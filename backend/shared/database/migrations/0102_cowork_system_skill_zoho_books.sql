-- =============================================================================
-- Migration: 0102_cowork_system_skill_zoho_books.sql
-- Description: Register the system skill for Zoho Books operations (all
--   modules: invoices, contacts, items, estimates, expenses, bills,
--   sales/purchase orders, customer payments, bank accounts). Full
--   instructions live in python service langgraph_cowork/skills/zoho-books/
--   SKILL.md; this row makes it discoverable/selectable in the Cowork UI
--   (same pattern as migration 0100).
-- =============================================================================

INSERT INTO cowork_skills (user_id, name, description, instructions, source, enabled)
SELECT NULL,
       'Zoho Books संचालन',
       'जुड़े Zoho Books connector (सभी modules: इनवॉयस, संपर्क, मदें, अनुमान, खर्च, बिल, आदेश, भुगतान, बैंक खाते) या Zoho Books MCP से लेखांकन जानकारी, सारांश व तुलना — REST प्रवाह read-only; MCP write कार्यों से पहले स्पष्ट पुष्टि।',
       'पूरी विधि python सेवा की skills/zoho-books/SKILL.md में है।',
       'system', TRUE
WHERE NOT EXISTS (
    SELECT 1 FROM cowork_skills
    WHERE source = 'system' AND name = 'Zoho Books संचालन'
);

-- =============================================================================
-- Migration: 0100_cowork_system_skills_zoho_aws.sql
-- Description: Register system skills for Zoho Mail, Zoho Projects and AWS
--   MCP operations. Full instructions live as SKILL.md files in the python
--   service (langgraph_cowork/skills/); rows here make them discoverable
--   and selectable in the Cowork UI (same pattern as migration 0089).
-- =============================================================================

INSERT INTO cowork_skills (user_id, name, description, instructions, source, enabled)
SELECT NULL,
       'Zoho Mail संचालन',
       'जुड़े Zoho Mail connector या Zoho MCP से ईमेल खोजना, पढ़ना और सारांश बनाना — read-only; भेजने/delete जैसे write कार्यों से पहले स्पष्ट पुष्टि।',
       'पूरी विधि python सेवा की skills/zoho-mail/SKILL.md में है।',
       'system', TRUE
WHERE NOT EXISTS (
    SELECT 1 FROM cowork_skills
    WHERE source = 'system' AND name = 'Zoho Mail संचालन'
);

INSERT INTO cowork_skills (user_id, name, description, instructions, source, enabled)
SELECT NULL,
       'Zoho Projects संचालन',
       'Zoho Projects portals और projects की जानकारी व स्थिति सारांश — read-only; record बदलने से पहले पुष्टि।',
       'पूरी विधि python सेवा की skills/zoho-projects/SKILL.md में है।',
       'system', TRUE
WHERE NOT EXISTS (
    SELECT 1 FROM cowork_skills
    WHERE source = 'system' AND name = 'Zoho Projects संचालन'
);

INSERT INTO cowork_skills (user_id, name, description, instructions, source, enabled)
SELECT NULL,
       'AWS MCP संचालन',
       'awslabs AWS API MCP और AWS Knowledge MCP से AWS docs व संसाधन जानकारी — पहले read-only, mutable कार्यों से पहले पुष्टि; credentials कभी print नहीं।',
       'पूरी विधि python सेवा की skills/aws-mcp/SKILL.md में है।',
       'system', TRUE
WHERE NOT EXISTS (
    SELECT 1 FROM cowork_skills
    WHERE source = 'system' AND name = 'AWS MCP संचालन'
);

-- =============================================================================
-- Migration: 0089_cowork.sql
-- Description: NASVEN Cowork workspace — user-owned AI agents, skills,
--   scheduled tasks, knowledge bases and conversations. Identity stays in
--   core-api users (single login); the LangGraph python service
--   (backend/services/heavy-worker/langgraph_cowork) only executes graphs
--   and never owns users. System skills (user_id NULL) are the built-in
--   jyotish skills shared by everyone; per-user on/off state for them lives
--   in cowork_skill_preferences.
-- =============================================================================

CREATE TABLE IF NOT EXISTS cowork_skills (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID REFERENCES users(id) ON DELETE CASCADE,
    name VARCHAR(200) NOT NULL,
    description TEXT NOT NULL,
    instructions TEXT,
    source VARCHAR(30) NOT NULL DEFAULT 'ui'
        CHECK (source IN ('system', 'ui', 'library')),
    enabled BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_cowork_skills_user ON cowork_skills(user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_cowork_skills_system ON cowork_skills(source) WHERE user_id IS NULL;

CREATE TABLE IF NOT EXISTS cowork_skill_preferences (
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    skill_id UUID NOT NULL REFERENCES cowork_skills(id) ON DELETE CASCADE,
    enabled BOOLEAN NOT NULL DEFAULT TRUE,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (user_id, skill_id)
);

CREATE TABLE IF NOT EXISTS cowork_agents (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    name VARCHAR(200) NOT NULL,
    description TEXT NOT NULL DEFAULT '',
    skills JSONB NOT NULL DEFAULT '[]'::jsonb,
    graph_id VARCHAR(60) NOT NULL DEFAULT 'chat_agent'
        CHECK (graph_id IN ('chat_agent', 'skill_agent')),
    source VARCHAR(30) NOT NULL DEFAULT 'ui'
        CHECK (source IN ('system', 'ui')),
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_cowork_agents_user ON cowork_agents(user_id, created_at ASC);

CREATE TABLE IF NOT EXISTS cowork_schedules (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    name VARCHAR(200) NOT NULL,
    prompt TEXT NOT NULL,
    cron_expr VARCHAR(120) NOT NULL DEFAULT '0 9 * * *',
    enabled BOOLEAN NOT NULL DEFAULT TRUE,
    last_run_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_cowork_schedules_user ON cowork_schedules(user_id, created_at DESC);

CREATE TABLE IF NOT EXISTS cowork_knowledge_bases (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    name VARCHAR(200) NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_cowork_kb_user ON cowork_knowledge_bases(user_id, created_at DESC);

CREATE TABLE IF NOT EXISTS cowork_kb_documents (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    kb_id UUID NOT NULL REFERENCES cowork_knowledge_bases(id) ON DELETE CASCADE,
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    title VARCHAR(300) NOT NULL,
    body TEXT NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_cowork_kb_docs_kb ON cowork_kb_documents(kb_id, created_at DESC);

CREATE TABLE IF NOT EXISTS cowork_conversations (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    agent_id UUID REFERENCES cowork_agents(id) ON DELETE SET NULL,
    graph_id VARCHAR(60) NOT NULL DEFAULT 'chat_agent'
        CHECK (graph_id IN ('chat_agent', 'skill_agent')),
    langgraph_thread_id VARCHAR(160),
    title VARCHAR(200) NOT NULL DEFAULT 'नवीन वार्तालाप',
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_cowork_conversations_user
    ON cowork_conversations(user_id, updated_at DESC);

-- कोई बिल्ट-इन सिस्टम स्किल नहीं (कोवर्क में ज्योतिष कॉपी नहीं, DESIGN.md §4C)।
-- उपयोगकर्ता अपनी स्किलें UI से बनाता है; सिस्टम स्किल रजिस्ट्री खाली रखी गई है।

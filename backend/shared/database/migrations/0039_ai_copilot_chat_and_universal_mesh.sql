-- Migration 0039: AI Copilot Chat Engine & Universal Cross-Module Mesh
-- NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
-- Adds interactive AI chat session memory and zero-copy cross-module relational foreign keys.

BEGIN;

-- 1. AI Chat Conversations
CREATE TABLE IF NOT EXISTS ai_chat_conversations (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    org_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    title VARCHAR(255) NOT NULL DEFAULT 'New Conversation',
    context_metadata JSONB DEFAULT '{}'::jsonb,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- 2. AI Chat Messages
CREATE TABLE IF NOT EXISTS ai_chat_messages (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    conversation_id UUID NOT NULL REFERENCES ai_chat_conversations(id) ON DELETE CASCADE,
    org_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    role VARCHAR(20) NOT NULL, -- 'user', 'assistant', 'system', 'tool'
    content TEXT NOT NULL,
    tool_calls JSONB DEFAULT '[]'::jsonb,
    tool_results JSONB DEFAULT '[]'::jsonb,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- 3. Cross-Module Mesh Relational Foreign Keys
ALTER TABLE desk_tickets 
    ADD COLUMN IF NOT EXISTS contact_id UUID REFERENCES crm_contacts(id) ON DELETE SET NULL;

ALTER TABLE lms_batch_students 
    ADD COLUMN IF NOT EXISTS contact_id UUID REFERENCES crm_contacts(id) ON DELETE SET NULL;

ALTER TABLE extension_activity_logs 
    ADD COLUMN IF NOT EXISTS contact_id UUID REFERENCES crm_contacts(id) ON DELETE SET NULL;

-- 4. B-Tree Composite Performance Indexes
CREATE INDEX IF NOT EXISTS idx_ai_chat_conv_org_user 
    ON ai_chat_conversations (org_id, user_id, updated_at DESC);

CREATE INDEX IF NOT EXISTS idx_ai_chat_msg_conv 
    ON ai_chat_messages (conversation_id, created_at ASC);

CREATE INDEX IF NOT EXISTS idx_desk_tickets_contact 
    ON desk_tickets (contact_id);

CREATE INDEX IF NOT EXISTS idx_lms_batch_students_contact 
    ON lms_batch_students (contact_id);

CREATE INDEX IF NOT EXISTS idx_ext_logs_contact 
    ON extension_activity_logs (contact_id);

-- 5. Backfill historical records where possible
UPDATE desk_tickets dt
SET contact_id = c.id
FROM users u, crm_contacts c
WHERE dt.contact_id IS NULL
  AND dt.creator_id = u.id
  AND dt.org_id = c.org_id
  AND u.email IS NOT NULL
  AND LOWER(u.email) = LOWER(c.email);

UPDATE lms_batch_students lbs
SET contact_id = c.id
FROM crm_contacts c
WHERE lbs.contact_id IS NULL
  AND (lbs.org_id = c.org_id::text OR lbs.org_id = c.org_id::varchar)
  AND (
    (lbs.guardian_email IS NOT NULL AND LOWER(lbs.guardian_email) = LOWER(c.email))
    OR (lbs.guardian_phone IS NOT NULL AND lbs.guardian_phone = c.phone)
  );

UPDATE extension_activity_logs eal
SET contact_id = c.id
FROM crm_contacts c
WHERE eal.contact_id IS NULL
  AND eal.org_id = c.org_id
  AND c.phone IS NOT NULL
  AND (eal.recipient = c.phone OR eal.sender = c.phone);

COMMIT;

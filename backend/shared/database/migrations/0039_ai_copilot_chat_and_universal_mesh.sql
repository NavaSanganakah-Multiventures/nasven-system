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

-- Lookup indexes for the mesh read paths. The contact resolver matches a user or
-- a phone number to a contact, and profile-360 reads comms by recipient/sender;
-- without these every such lookup scanned the whole table.
CREATE INDEX IF NOT EXISTS idx_crm_org_phone 
    ON crm_contacts (org_id, phone);

CREATE INDEX IF NOT EXISTS idx_ext_logs_org_recipient 
    ON extension_activity_logs (org_id, recipient);

CREATE INDEX IF NOT EXISTS idx_ext_logs_org_sender 
    ON extension_activity_logs (org_id, sender);

-- 5. Backfill historical records where possible.
--    Email and phone are NOT unique, so a plain join can pick an arbitrary
--    contact. DISTINCT ON + a stable ORDER BY makes the choice deterministic
--    (oldest contact wins) and keeps the migration re-runnable.
UPDATE desk_tickets dt
SET contact_id = sub.contact_id
FROM (
  SELECT DISTINCT ON (t.id) t.id AS ticket_id, c.id AS contact_id
  FROM desk_tickets t
  JOIN users u ON u.id = t.creator_id
  JOIN crm_contacts c ON c.org_id = t.org_id AND LOWER(c.email) = LOWER(u.email)
  WHERE t.contact_id IS NULL
    AND u.email IS NOT NULL
    AND c.email IS NOT NULL
  ORDER BY t.id, c.created_at ASC, c.id ASC
) sub
WHERE dt.id = sub.ticket_id;

UPDATE lms_batch_students lbs
SET contact_id = sub.contact_id
FROM (
  SELECT DISTINCT ON (b.id) b.id AS row_id, c.id AS contact_id
  FROM lms_batch_students b
  JOIN crm_contacts c
    ON c.org_id::text = b.org_id
   AND (
     (b.guardian_email IS NOT NULL AND LOWER(c.email) = LOWER(b.guardian_email))
     OR (b.guardian_phone IS NOT NULL AND c.phone = b.guardian_phone)
   )
  WHERE b.contact_id IS NULL
  ORDER BY b.id, c.created_at ASC, c.id ASC
) sub
WHERE lbs.id = sub.row_id;

UPDATE extension_activity_logs eal
SET contact_id = sub.contact_id
FROM (
  SELECT DISTINCT ON (l.id) l.id AS log_id, c.id AS contact_id
  FROM extension_activity_logs l
  JOIN crm_contacts c
    ON c.org_id = l.org_id
   AND c.phone IS NOT NULL
   AND (l.recipient = c.phone OR l.sender = c.phone)
  WHERE l.contact_id IS NULL
  ORDER BY l.id, c.created_at ASC, c.id ASC
) sub
WHERE eal.id = sub.log_id;

COMMIT;

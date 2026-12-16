-- =============================================================================
-- Migration: 0091_cowork_kb_composite_fk.sql
-- Description: Defense-in-depth for cowork knowledge documents — composite
--   FK (kb_id, user_id) -> cowork_knowledge_bases(id, user_id) so a document
--   can never point at another user's knowledge base even if an app path
--   forgets the ownership check. Replaces the single-column FK from 0089.
-- =============================================================================

ALTER TABLE cowork_knowledge_bases
    ADD CONSTRAINT uq_cowork_kb_id_user UNIQUE (id, user_id);

DO $$
BEGIN
    IF EXISTS (
        SELECT 1 FROM pg_constraint WHERE conname = 'cowork_kb_documents_kb_id_fkey'
    ) THEN
        ALTER TABLE cowork_kb_documents
            DROP CONSTRAINT cowork_kb_documents_kb_id_fkey;
    END IF;
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint WHERE conname = 'fk_cowork_kb_docs_kb_user'
    ) THEN
        ALTER TABLE cowork_kb_documents
            ADD CONSTRAINT fk_cowork_kb_docs_kb_user
            FOREIGN KEY (kb_id, user_id)
            REFERENCES cowork_knowledge_bases(id, user_id)
            ON DELETE CASCADE;
    END IF;
END $$;

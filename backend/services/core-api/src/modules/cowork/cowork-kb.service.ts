/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Cowork knowledge bases + documents (migration 0089), per-user capped.
 */

import { db } from '../../core/db/pool';
import {
  CoworkError,
  CoworkKbDocumentRow,
  CoworkKbRow,
  CoworkKbWithDocs,
} from './cowork.types';

const MAX_KBS_PER_USER = 20;
const MAX_DOCS_PER_KB = 200;

async function q<T>(text: string, params: unknown[] = []): Promise<T[]> {
  const result = await db.query<T>(text, params);
  return result.rows;
}

export async function listKnowledgeBases(userId: string): Promise<CoworkKbWithDocs[]> {
  const kbs = await q<CoworkKbRow>(
    'SELECT * FROM cowork_knowledge_bases WHERE user_id = $1 ORDER BY created_at DESC',
    [userId]
  );
  if (!kbs.length) return [];
  const docs = await q<CoworkKbDocumentRow>(
    'SELECT * FROM cowork_kb_documents WHERE user_id = $1 ORDER BY created_at DESC',
    [userId]
  );
  return kbs.map((kb) => ({ ...kb, documents: docs.filter((d) => d.kb_id === kb.id) }));
}

/**
 * Recent-documents variant for chat context: same shape as
 * listKnowledgeBases but the documents query is capped in SQL, so a
 * 200-doc KB never loads every body into memory on each message.
 * When kbIds are given only those bases are returned (chat mentions);
 * documents are the most recent across them (LIMIT 24 — the chat
 * formatter caps further to 12 docs / 24k chars).
 */
export async function listKnowledgeBasesRecent(
  userId: string,
  kbIds?: string[]
): Promise<CoworkKbWithDocs[]> {
  const kbs = await q<CoworkKbRow>(
    'SELECT * FROM cowork_knowledge_bases WHERE user_id = $1 ORDER BY created_at DESC',
    [userId]
  );
  const wanted = kbIds?.length ? kbs.filter((k) => kbIds.includes(k.id)) : kbs;
  if (!wanted.length) return [];
  const docs = await q<CoworkKbDocumentRow>(
    'SELECT * FROM cowork_kb_documents WHERE user_id = $1 AND kb_id = ANY($2) ORDER BY created_at DESC LIMIT 24',
    [userId, wanted.map((k) => k.id)]
  );
  return wanted.map((kb) => ({ ...kb, documents: docs.filter((d) => d.kb_id === kb.id) }));
}

export async function createKnowledgeBase(
  userId: string,
  name: string
): Promise<CoworkKbWithDocs> {
  const count = await q<{ c: number }>(
    'SELECT COUNT(*)::int AS c FROM cowork_knowledge_bases WHERE user_id = $1',
    [userId]
  );
  if ((count[0]?.c ?? 0) >= MAX_KBS_PER_USER) {
    throw new CoworkError(409, 'LIMIT_EXCEEDED', `ज्ञान आधार सीमा पूर्ण है (अधिकतम ${MAX_KBS_PER_USER})`);
  }
  const rows = await q<CoworkKbRow>(
    'INSERT INTO cowork_knowledge_bases (user_id, name) VALUES ($1, $2) RETURNING *',
    [userId, name]
  );
  return { ...rows[0], documents: [] };
}

export async function deleteKnowledgeBase(userId: string, id: string): Promise<void> {
  const rows = await q<{ id: string }>(
    'DELETE FROM cowork_knowledge_bases WHERE id = $1 AND user_id = $2 RETURNING id',
    [id, userId]
  );
  if (!rows.length) throw new CoworkError(404, 'NOT_FOUND', 'ज्ञान आधार नहीं मिला');
}

export type KbDocumentSource = 'manual' | 'url' | 'custom_api' | 'mcp' | 'zoho' | 'connector';

export interface KbDocumentInput {
  title: string;
  body: string;
  source?: KbDocumentSource;
  sourceRef?: string;
}

export async function addKbDocument(
  userId: string,
  kbId: string,
  input: KbDocumentInput
): Promise<CoworkKbDocumentRow> {
  const kb = await q<{ id: string }>(
    'SELECT id FROM cowork_knowledge_bases WHERE id = $1 AND user_id = $2',
    [kbId, userId]
  );
  if (!kb.length) throw new CoworkError(404, 'NOT_FOUND', 'ज्ञान आधार नहीं मिला');
  const count = await q<{ c: number }>(
    'SELECT COUNT(*)::int AS c FROM cowork_kb_documents WHERE kb_id = $1 AND user_id = $2',
    [kbId, userId]
  );
  if ((count[0]?.c ?? 0) >= MAX_DOCS_PER_KB) {
    throw new CoworkError(409, 'LIMIT_EXCEEDED', `दस्तावेज़ सीमा पूर्ण है (अधिकतम ${MAX_DOCS_PER_KB} प्रति ज्ञान आधार)`);
  }
  const rows = await q<CoworkKbDocumentRow>(
    `INSERT INTO cowork_kb_documents (kb_id, user_id, title, body, source, source_ref)
     VALUES ($1, $2, $3, $4, $5, $6) RETURNING *`,
    [
      kbId,
      userId,
      input.title,
      input.body,
      input.source ?? 'manual',
      input.sourceRef ? input.sourceRef.slice(0, 500) : null,
    ]
  );
  return rows[0];
}

export async function deleteKbDocument(
  userId: string,
  kbId: string,
  docId: string
): Promise<void> {
  const rows = await q<{ id: string }>(
    'DELETE FROM cowork_kb_documents WHERE id = $1 AND kb_id = $2 AND user_id = $3 RETURNING id',
    [docId, kbId, userId]
  );
  if (!rows.length) throw new CoworkError(404, 'NOT_FOUND', 'दस्तावेज़ नहीं मिला');
}

/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Cowork LangGraph thread read/delete helpers (split out of cowork-stream.ts
 * to stay under the Rule 12 line limit).
 */

import { CoworkConversationRow } from './cowork.types';
import { lgFetch } from './cowork-langgraph';

export async function fetchThreadMessages(
  conversation: CoworkConversationRow
): Promise<unknown[]> {
  if (!conversation.langgraph_thread_id) return [];
  const res = await lgFetch(
    `/threads/${conversation.langgraph_thread_id}/state`,
    {},
    15000
  );
  if (!res.ok) return [];
  const data = (await res.json().catch(() => null)) as
    | { values?: { messages?: unknown[] }; messages?: unknown[] }
    | null;
  return data?.values?.messages ?? data?.messages ?? [];
}

/** Best-effort upstream thread deletion (privacy on conversation delete). */
export async function deleteLangGraphThread(
  conversation: CoworkConversationRow
): Promise<boolean> {
  const threadId = conversation.langgraph_thread_id;
  if (!threadId) return false;
  try {
    const res = await lgFetch(`/threads/${threadId}`, { method: 'DELETE' }, 10000);
    return res.ok;
  } catch {
    return false;
  }
}

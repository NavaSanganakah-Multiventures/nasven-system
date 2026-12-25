/**
 * Read visible assistant text from a stream message. The wait path accepts
 * both LangGraph type=ai and role=assistant. Match those representations,
 * preserve whitespace in partial stream text, and ignore non-text blocks.
 */
export function readAssistantStreamText(message: unknown): string {
  if (!message || typeof message !== 'object' || Array.isArray(message)) return '';
  const m = message as { type?: unknown; role?: unknown; content?: unknown };
  const assistant = m.type === 'ai' || (m.role === 'assistant' && m.type === undefined);
  if (!assistant || (m.role !== undefined && m.role !== 'assistant' && m.role !== 'ai')) return '';
  if (typeof m.content === 'string') return m.content;
  if (!Array.isArray(m.content)) return '';
  return m.content.map(block => {
    if (!block || typeof block !== 'object' || Array.isArray(block)) return '';
    const b = block as { type?: unknown; text?: unknown };
    if (b.type !== undefined && b.type !== 'text') return '';
    return typeof b.text === 'string' ? b.text : '';
  }).join('');
}

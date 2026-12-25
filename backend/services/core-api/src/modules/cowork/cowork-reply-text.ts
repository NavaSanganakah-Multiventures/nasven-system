/**
 * Read visible assistant text from a stream message. The wait path accepts
 * both LangGraph type=ai and role=assistant. Match those representations,
 * preserve whitespace in partial stream text, and ignore non-text blocks.
 */
/** Single assistant-recognition rule shared by stream and wait paths:
 *  LangGraph `type=ai`, or a bare `role=assistant` with no type; an
 *  explicit contradictory role disqualifies the message. */
export function isAssistantMessage(message: unknown): boolean {
  if (!message || typeof message !== 'object' || Array.isArray(message)) return false;
  const m = message as { type?: unknown; role?: unknown };
  const assistant = m.type === 'ai' || (m.role === 'assistant' && m.type === undefined);
  return assistant && (m.role === undefined || m.role === 'assistant' || m.role === 'ai');
}

export function readAssistantStreamText(message: unknown): string {
  if (!isAssistantMessage(message)) return '';
  const m = message as { content?: unknown };
  if (typeof m.content === 'string') return m.content;
  if (!Array.isArray(m.content)) return '';
  return m.content.map(block => {
    if (!block || typeof block !== 'object' || Array.isArray(block)) return '';
    const b = block as { type?: unknown; text?: unknown };
    if (b.type !== undefined && b.type !== 'text') return '';
    return typeof b.text === 'string' ? b.text : '';
  }).join('');
}

// Upstream error text can include provider details; expose only a fixed message.
export const LANGGRAPH_RUN_FAILED = 'एजेंट का अनुरोध असफल रहा। मॉडल, प्रदाता और उसकी उपलब्ध सीमा जाँचें।';

/** Decode one complete SSE frame, including CRLF and multi-line data. */
export function readLanggraphSseFrame(block: string): { event: string; data: string } {
  let event = '';
  const data: string[] = [];
  for (const line of block.split(/\r?\n/)) {
    if (line.startsWith('event:')) event = line.slice(6).trim();
    if (line.startsWith('data:')) data.push(line.slice(5).replace(/^ /, ''));
  }
  return { event, data: data.join('\n') };
}

/** Agent Server may return a run failure as a top-level __error__ on /wait. */
export function hasLanggraphWaitError(result: unknown): boolean {
  if (!result || typeof result !== 'object' || Array.isArray(result)) return false;
  return Object.prototype.hasOwnProperty.call(result, '__error__') &&
    (result as { __error__?: unknown }).__error__ != null;
}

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

/** Classify only an exact, allowlisted upstream exception name. Never return its
 * message, headers, provider payload or any arbitrary upstream string. */
export function classifyLanggraphRunError(payload: unknown): { code: string; message: string } {
  const fallback = { code: 'AGENT_RUN_FAILED', message: LANGGRAPH_RUN_FAILED };
  if (typeof payload === 'string') {
    if (payload.length > 65_536) return fallback;
    // A bare exception name can also be carried by the wait/stream envelope.
    // A non-JSON string is still subject to the exact-name allowlist below.
    try { payload = JSON.parse(payload); } catch { /* keep the string */ }
  }
  const errorName = typeof payload === 'string' ? payload :
    payload && typeof payload === 'object' && !Array.isArray(payload) &&
    Object.prototype.hasOwnProperty.call(payload, 'error') ? (payload as { error?: unknown }).error : undefined;
  switch (errorName) {
    case 'AuthenticationError': case 'ModelAuthenticationError':
      return { code: 'AGENT_MODEL_AUTH', message: 'मॉडल प्रदाता ने प्रमाणीकरण अस्वीकार किया। कनेक्शन सेटिंग जाँचें।' };
    case 'PermissionDeniedError': case 'ModelPermissionDeniedError':
      return { code: 'AGENT_MODEL_PERMISSION', message: 'चुने हुए मॉडल के लिए प्रदाता की अनुमति उपलब्ध नहीं है।' };
    case 'RateLimitError': case 'ModelRateLimitError':
      return { code: 'AGENT_MODEL_LIMIT', message: 'मॉडल प्रदाता की उपयोग सीमा पूरी हो गई है। अपनी उपलब्ध सीमा जाँचें।' };
    case 'NotFoundError': case 'ModelNotFoundError':
      return { code: 'AGENT_MODEL_NOT_FOUND', message: 'प्रदाता को चुना हुआ मॉडल नहीं मिला। मॉडल का नाम जाँचें।' };
    case 'BadRequestError': case 'ModelInvalidRequestError': case 'ContextOverflowError':
    case 'UnprocessableEntityError':
      return { code: 'AGENT_MODEL_REQUEST', message: 'मॉडल अनुरोध स्वीकार नहीं हुआ। मॉडल की क्षमताएँ और संदर्भ सीमा जाँचें।' };
    case 'APITimeoutError': case 'ModelTimeoutError':
      return { code: 'AGENT_MODEL_TIMEOUT', message: 'मॉडल प्रदाता ने समय सीमा में उत्तर नहीं दिया।' };
    case 'APIConnectionError': case 'ModelConnectionError':
      return { code: 'AGENT_MODEL_CONNECTION', message: 'मॉडल प्रदाता से संपर्क नहीं हुआ। कनेक्शन जाँचें।' };
    case 'APIError': case 'ModelAPIError': case 'APIStatusError':
    case 'InternalServerError': case 'IncompleteStreamError':
      return { code: 'AGENT_MODEL_UPSTREAM', message: 'मॉडल प्रदाता का उत्तर पूरा नहीं हुआ या उसकी सेवा असफल रही।' };
    default: return fallback;
  }
}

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

/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Cowork chat stream (SSE) parsing + no-duplicate-rerun guards.
 *
 * A dispatched stream request may already have started or billed a run,
 * even if fetch rejects or the response ends with zero bytes. Do not infer
 * non-acceptance from the absence of a reply.
 */

export interface CoworkStreamEventPayload {
  type?: string;
  text?: string;
  reply?: string;
  message?: string;
  code?: string;
}

/** A stable, client-visible stream failure. Never automatically resend it. */
export class CoworkStreamError extends Error {
  readonly code?: string;

  constructor(message: string, opts: { code?: string } = {}) {
    super(message);
    this.name = 'CoworkStreamError';
    this.code = opts.code;
  }
}

/** A response is complete only after a nonempty done frame. */
export function requireCompletedReply(doneReceived: boolean, reply: string): string {
  if (!doneReceived) {
    throw new CoworkStreamError('स्ट्रीम बीच में टूट गई — उत्तर पूरा नहीं आया', { code: 'AGENT_STREAM_INTERRUPTED' });
  }
  if (!reply.trim()) throw new CoworkStreamError('खाली उत्तर', { code: 'AGENT_EMPTY_REPLY' });
  return reply;
}

/** Split complete SSE frames; LF, CRLF and CR may be mixed.
 * Keep a trailing CR until more bytes arrive (or EOF) because it may be
 * the first half of CRLF. Never count CRLF as two line endings.
 */
export function drainSseFrames(buffer: string, eof = false): { frames: string[]; rest: string } {
  const frames: string[] = [];
  let frameStart = 0;
  let previousBreak = -1;
  for (let i = 0; i < buffer.length;) {
    const ch = buffer[i];
    if (ch !== '\r' && ch !== '\n') {
      previousBreak = -1;
      i++;
      continue;
    }
    if (ch === '\r' && i + 1 === buffer.length && !eof) break;
    const next = ch === '\r' && buffer[i + 1] === '\n' ? i + 2 : i + 1;
    if (previousBreak !== -1) {
      frames.push(buffer.slice(frameStart, previousBreak));
      frameStart = next;
      previousBreak = -1;
    } else {
      previousBreak = i;
    }
    i = next;
  }
  return { frames, rest: buffer.slice(frameStart) };
}

/**
 * Joined `data:` payload of one SSE frame (multi-line data joined per SSE
 * spec). Returns null for comment-only frames such as `: ping` keep-alives,
 * which must not reset the idle timer.
 */
export function sseFramePayload(frame: string): string | null {
  const lines: string[] = [];
  for (const line of frame.split(/\r\n|\r|\n/)) {
    if (!line.startsWith('data:')) continue;
    const value = line.slice(5);
    lines.push(value.startsWith(' ') ? value.slice(1) : value);
  }
  return lines.length ? lines.join('\n') : null;
}


/**
 * Consume one response, completing on the first valid terminal event rather
 * than waiting for the relay to close its HTTP body. A valid done reply is
 * authoritative; EOF without done remains an interruption.
 */
export async function readCompletedStream(
  body: ReadableStream<Uint8Array>,
  callbacks: { onDelta: (text: string) => void; onData?: () => void; onSessionExpired?: () => void }
): Promise<string> {
  const reader = body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';
  let reply = '';
  let completed = false;

  function drain(flushTail: boolean): void {
    const { frames, rest } = drainSseFrames(buffer, flushTail);
    buffer = flushTail ? '' : rest;
    const all = flushTail && rest.trim() ? [...frames, rest] : frames;
    for (const frame of all) {
      const payload = sseFramePayload(frame);
      if (payload === null) continue;
      let ev: CoworkStreamEventPayload;
      try {
        ev = JSON.parse(payload) as CoworkStreamEventPayload;
      } catch {
        continue;
      }
      if (!ev || typeof ev !== 'object' || Array.isArray(ev)) continue;
      // A valid structured relay event is activity even without text.
      callbacks.onData?.();
      if (ev.type === 'delta' && typeof ev.text === 'string' && ev.text) {
        reply += ev.text;
        callbacks.onDelta(ev.text);
      } else if (ev.type === 'done') {
        reply = requireCompletedReply(true, typeof ev.reply === 'string' ? ev.reply : '');
        completed = true;
        return;
      } else if (ev.type === 'error') {
        const message = typeof ev.message === 'string' ? ev.message : '';
        const code = typeof ev.code === 'string' ? ev.code : undefined;
        if (message.includes('Authorization')) {
          callbacks.onSessionExpired?.();
          throw new CoworkStreamError('आपका सत्र समाप्त हो गया है। कृपया पुनः लॉगिन करें।', { code: code || 'SESSION_EXPIRED' });
        }
        throw new CoworkStreamError(message || 'स्ट्रीम त्रुटि', { code });
      }
    }
  }

  try {
    while (!completed) {
      const { done, value } = await reader.read();
      if (done) {
        buffer += decoder.decode();
        drain(true);
        break;
      }
      buffer += decoder.decode(value, { stream: true });
      drain(false);
    }
    return requireCompletedReply(completed, reply);
  } finally {
    // The producer may never settle cancellation. Do not wait for it.
    void reader.cancel().catch(() => undefined);
    reader.releaseLock();
  }
}

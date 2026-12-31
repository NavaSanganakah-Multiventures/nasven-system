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

// Backend limits assistant text to 200,000 UTF-16 code units. JSON can expand
// each into six ASCII units (escaped controls/surrogates); leave envelope room.
// This is a per-frame decoded limit, not a limit on valid cumulative traffic.
export const MAX_SSE_FRAME_CODE_UNITS = 1_250_000;

function frameTooLarge(): CoworkStreamError {
  return new CoworkStreamError('स्ट्रीम का एक संदेश बहुत बड़ा है', { code: 'AGENT_STREAM_FRAME_TOO_LARGE' });
}

/** Stateful SSE framing: scan each chunk once, retaining only current-frame
 * pieces, a possible first line break, and a split trailing CR. Yield frames
 * lazily so a terminal reply never inspects bytes after its own frame. */
export class SseFrameDecoder {
  private parts: string[] = [];
  private size = 0;
  private previousBreak = '';
  private pendingCR = false;
  private scanned = 0;

  /** Deterministic scan-work observation for fragmentation regression tests. */
  get scannedCodeUnits(): number { return this.scanned; }

  private append(part: string): void {
    if (!part) return;
    if (this.size + part.length > MAX_SSE_FRAME_CODE_UNITS) throw frameTooLarge();
    this.parts.push(part);
    this.size += part.length;
  }

  *push(chunk: string, eof = false): Generator<string> {
    if (!chunk && !eof) return;
    const input = this.pendingCR ? '\r' + chunk : chunk;
    this.pendingCR = false;
    let runStart = 0;
    for (let i = 0; i < input.length;) {
      const ch = input[i];
      this.scanned++;
      if (ch !== '\r' && ch !== '\n') {
        if (this.previousBreak) {
          this.append(this.previousBreak);
          this.previousBreak = '';
        }
        if (this.size + i - runStart >= MAX_SSE_FRAME_CODE_UNITS) throw frameTooLarge();
        i++;
        continue;
      }
      this.append(input.slice(runStart, i));
      if (ch === '\r' && i + 1 === input.length && !eof) {
        this.pendingCR = true;
        runStart = input.length;
        break;
      }
      const lineBreak = ch === '\r' && input[i + 1] === '\n' ? '\r\n' : ch;
      this.scanned += lineBreak.length - 1;
      i += lineBreak.length;
      runStart = i;
      if (this.previousBreak) {
        const frame = this.parts.join('');
        this.parts = [];
        this.size = 0;
        this.previousBreak = '';
        yield frame;
      } else {
        this.previousBreak = lineBreak;
      }
    }
    this.append(input.slice(runStart));
  }

  remainder(): string {
    return this.parts.join('') + this.previousBreak + (this.pendingCR ? '\r' : '');
  }
}

/** One-shot framing compatibility helper; streaming callers retain the decoder. */
export function drainSseFrames(buffer: string, eof = false): { frames: string[]; rest: string } {
  const decoder = new SseFrameDecoder();
  return { frames: [...decoder.push(buffer, eof)], rest: decoder.remainder() };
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
  const framing = new SseFrameDecoder();
  let reply = '';
  let completed = false;

  function drain(frames: Iterable<string>): void {
    for (const frame of frames) {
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
        if (code === 'SESSION_EXPIRED') {
          callbacks.onSessionExpired?.();
          throw new CoworkStreamError('आपका सत्र समाप्त हो गया है। कृपया पुनः लॉगिन करें।', { code });
        }
        throw new CoworkStreamError(message || 'स्ट्रीम त्रुटि', { code });
      }
    }
  }

  try {
    while (!completed) {
      const { done, value } = await reader.read();
      if (done) {
        drain(framing.push(decoder.decode(), true));
        if (!completed) {
          const rest = framing.remainder();
          if (rest.trim()) drain([rest]);
        }
        break;
      }
      drain(framing.push(decoder.decode(value, { stream: true })));
    }
    return requireCompletedReply(completed, reply);
  } finally {
    // The producer may never settle cancellation. Do not wait for it.
    void reader.cancel().catch(() => undefined);
    reader.releaseLock();
  }
}

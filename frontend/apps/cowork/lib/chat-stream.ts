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

/** Split complete SSE frames out of a buffer; handles LF and CRLF framing. */
export function drainSseFrames(buffer: string): { frames: string[]; rest: string } {
  const frames: string[] = [];
  let rest = buffer;
  for (;;) {
    const match = /\r\n\r\n|\n\n/.exec(rest);
    if (!match) break;
    frames.push(rest.slice(0, match.index));
    rest = rest.slice(match.index + match[0].length);
  }
  return { frames, rest };
}

/**
 * Joined `data:` payload of one SSE frame (multi-line data joined per SSE
 * spec). Returns null for comment-only frames such as `: ping` keep-alives,
 * which must not reset the idle timer.
 */
export function sseFramePayload(frame: string): string | null {
  const lines: string[] = [];
  for (const line of frame.split(/\r?\n/)) {
    if (!line.startsWith('data:')) continue;
    const value = line.slice(5);
    lines.push(value.startsWith(' ') ? value.slice(1) : value);
  }
  return lines.length ? lines.join('\n') : null;
}

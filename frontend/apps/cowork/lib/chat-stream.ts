/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Cowork chat stream (SSE) parsing + no-duplicate-rerun guards.
 *
 * A streamed chat send may already have started (and billed) an upstream
 * run. The non-stream fallback must therefore only fire when the stream
 * was never accepted: no bytes, no events. Anything else is surfaced to
 * the user as an error and left to an explicit manual retry.
 */

export interface CoworkStreamEventPayload {
  type?: string;
  text?: string;
  reply?: string;
  message?: string;
  code?: string;
}

/**
 * Stream failure with acceptance state. `accepted` means the upstream run
 * may have started (response/bytes/events seen) — re-running the same
 * message automatically could duplicate the turn and double-bill.
 */
export class CoworkStreamError extends Error {
  readonly accepted: boolean;
  readonly code?: string;

  constructor(message: string, opts: { accepted: boolean; code?: string }) {
    super(message);
    this.name = 'CoworkStreamError';
    this.accepted = opts.accepted;
    this.code = opts.code;
  }
}

/**
 * Auto-fallback (non-stream re-send) is allowed ONLY before acceptance:
 * nothing streamed, nothing accepted upstream, and not an abort/timeout
 * (the upstream run may still complete in the abort case).
 */
export function shouldAutoFallback(args: {
  accepted: boolean;
  streamedText: string;
  aborted: boolean;
}): boolean {
  return !args.accepted && !args.streamedText.trim() && !args.aborted;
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
 * which must not reset the idle timer nor mark a run accepted by themselves.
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

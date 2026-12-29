/**
 * Cowork SSE response: relay deltas and keep-alives, but publish terminal done
 * only after the upstream iterator (including finalizers) and best-effort
 * conversation metadata update have settled.
 */
import type { CoworkStreamEvent } from './cowork-stream';
import { CoworkError } from './cowork.types';

export function createCoworkSseBody(
  iterator: AsyncIterator<CoworkStreamEvent>,
  touchConversation: () => Promise<void>
): ReadableStream<Uint8Array> {
  const encoder = new TextEncoder();
  let exhausted = false;
  let closing: Promise<unknown> | undefined;
  const closeIterator = async () => {
    if (exhausted) return;
    closing ??= Promise.resolve().then(() => iterator.return?.(undefined as never)).catch(() => undefined);
    await closing;
  };
  return new ReadableStream<Uint8Array>({
    start: async (controller) => {
      const enqueue = (chunk: string): boolean => {
        try {
          controller.enqueue(encoder.encode(chunk));
          return true;
        } catch {
          return false;
        }
      };
      try {
        // Keep one next() pending, and clear each ping timer even on rejection.
        let pending = iterator.next();
        let terminal: Extract<CoworkStreamEvent, { type: 'done' }> | undefined;
        for (;;) {
          let pingTimer: ReturnType<typeof setTimeout> | undefined;
          const ping = new Promise<{ kind: 'ping' }>((resolve) => {
            pingTimer = setTimeout(() => resolve({ kind: 'ping' }), 15000);
          });
          const raced = await Promise.race([
            pending.then((v) => ({ kind: 'next' as const, v })),
            ping,
          ]).finally(() => clearTimeout(pingTimer));
          if (raced.kind === 'ping') {
            if (!enqueue(': ping\n\n')) break;
            continue;
          }
          if (raced.v.done) {
            exhausted = true;
            break;
          }
          // The upstream records usage before yielding done. Hold that event
          // until iteration and metadata settle so cancelling the HTTP body
          // after done cannot interrupt finalization or race title refresh.
          if (raced.v.value.type === 'done') terminal = raced.v.value;
          else if (!enqueue(`data: ${JSON.stringify(raced.v.value)}\n\n`)) break;
          pending = iterator.next();
        }
        await touchConversation().catch(() => undefined);
        if (exhausted && terminal) {
          enqueue(`data: ${JSON.stringify(terminal)}\n\n`);
        }
      } catch (e) {
        const message = e instanceof CoworkError ? e.message : 'एजेंट सेवा से उत्तर नहीं मिला';
        const code = e instanceof CoworkError ? e.code : 'AGENT_UPSTREAM_ERROR';
        enqueue(`data: ${JSON.stringify({ type: 'error', code, message })}\n\n`);
      } finally {
        await closeIterator();
        try {
          controller.close();
        } catch {
          /* already closed */
        }
      }
    },
    cancel: closeIterator,
  });
}

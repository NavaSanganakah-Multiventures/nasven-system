// NASVEN Cowork — chat stream (C3) regression tests: शुद्ध TS, कोई DOM/network नहीं.
// Run: npx tsx lib/chat-stream.test.ts  (frontend/apps/cowork से)
import {
  CoworkStreamError,
  drainSseFrames,
  readCompletedStream,
  requireCompletedReply,
  sseFramePayload,
} from './chat-stream';

function assert(condition: boolean, message: string): void {
  if (!condition) {
    throw new Error(`FAIL: ${message}`);
  }
  console.log(`[PASS] ${message}`);
}

// 1. LF और CRLF दोनों framing से frames निकलते हैं
const lf = drainSseFrames('data: {"type":"delta"}\n\ndata: {"type":"done"}\n\npartial');
assert(lf.frames.length === 2 && lf.rest === 'partial', 'LF frames drain होते हैं, बाकी buffer बचता है');
const crlf = drainSseFrames('data: {"type":"delta"}\r\n\r\n');
assert(crlf.frames.length === 1 && crlf.rest === '', 'CRLF frames drain होते हैं');

// CR-only / mixed separators, including CRLF split across network chunks.
const endings = ['\n', '\r\n', '\r'];
for (const first of endings) {
  for (const second of endings) {
    // A CR followed by LF is one CRLF terminator, not two.
    if (first === '\r' && second === '\n') continue;
    const input = `data: one${first}${second}data: two\n\npartial`;
    for (let split = 0; split <= input.length; split++) {
      const a = drainSseFrames(input.slice(0, split));
      const b = drainSseFrames(a.rest + input.slice(split), true);
      assert(
        [...a.frames, ...b.frames].map(sseFramePayload).join('|') === 'one|two' &&
          b.rest === 'partial',
        `SSE mixed separator survives split ${split} (${JSON.stringify([first, second])})`
      );
    }
  }
}
const pendingCr = drainSseFrames('data: x\r\r');
assert(pendingCr.frames.length === 0, 'trailing CR waits for a possible LF');
const crEof = drainSseFrames(pendingCr.rest, true);
assert(crEof.frames.length === 1 && crEof.rest === '', 'CR-only final separator is drained at EOF');
assert(
  drainSseFrames('data: x\r\n', true).frames.length === 0,
  'one CRLF cannot masquerade as a blank-line separator'
);
assert(sseFramePayload('data: a\rdata: b\r\ndata: c\ndata: d') === 'a\nb\nc\nd',
  'mixed line endings preserve all data lines');

// 2. ping comment frame payload नहीं है; multi-line data जुड़ता है
assert(sseFramePayload(': ping') === null, 'ping comment का payload null है (timer reset नहीं)');
assert(
  sseFramePayload('data: {"a":\ndata: 1}') === '{"a":\n1}',
  'multi-line data payload एक JSON में जुड़ता है'
);

// 3. An empty or partial stream cannot be reported as completed.
function interruptionCode(done: boolean, text: string): string | undefined {
  try { requireCompletedReply(done, text); return undefined; }
  catch (e) { return e instanceof CoworkStreamError ? e.code : undefined; }
}
assert(interruptionCode(false, '') === 'AGENT_STREAM_INTERRUPTED', 'zero-byte EOF is not a complete reply');
assert(interruptionCode(false, 'आंशिक') === 'AGENT_STREAM_INTERRUPTED', 'partial EOF is not a complete reply');
assert(interruptionCode(true, ' ') === 'AGENT_EMPTY_REPLY', 'empty done is a distinct error');
assert(requireCompletedReply(true, 'नमस्ते') === 'नमस्ते', 'only nonempty done returns a reply');

// 4. Stable code survives the error object; no retry eligibility inferred.
const truncated = new CoworkStreamError('टूटी स्ट्रीम', { code: 'AGENT_TIMEOUT' });
assert(truncated.code === 'AGENT_TIMEOUT', 'error code is preserved');

async function streamTests(): Promise<void> {
  const encoder = new TextEncoder();
  const frame = (event: unknown) => `data: ${JSON.stringify(event)}\n\n`;
  const deltas: string[] = [];
  let cancelled = false;
  const hanging = new ReadableStream<Uint8Array>({
    start(controller) {
      const data = encoder.encode(frame({ type: 'delta', text: 'नमस्ते' }) + frame({ type: 'done', reply: 'पूरा उत्तर' }) + frame({ type: 'delta', text: 'ignore after done' }));
      // Split inside a multibyte character to exercise the streaming decoder.
      const split = data.findIndex((byte) => byte >= 0xe0) + 1;
      controller.enqueue(data.slice(0, split));
      controller.enqueue(data.slice(split));
    },
    cancel() {
      cancelled = true;
      return new Promise<void>(() => { /* relay never acknowledges cancellation */ });
    },
  });
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    const result = await Promise.race([
      readCompletedStream(hanging, { onDelta: (delta) => deltas.push(delta) }),
      new Promise<never>((_, reject) => { timer = setTimeout(() => reject(new Error('did not finish on done')), 500); }),
    ]);
    assert(result === 'पूरा उत्तर', 'done finishes without HTTP EOF or cancellation acknowledgement');
    assert(deltas.join('') === 'नमस्ते', 'multibyte text survives chunk split; post-done events ignored');
    assert(cancelled && !hanging.locked, 'completed stream reader is cancelled and unlocked');
  } finally {
    clearTimeout(timer);
  }

  async function readClosed(...events: unknown[]): Promise<string | undefined> {
    const stream = new ReadableStream<Uint8Array>({
      start(controller) {
        controller.enqueue(encoder.encode(events.map(frame).join('')));
        controller.close();
      },
    });
    try { return await readCompletedStream(stream, { onDelta: () => {} }); }
    catch (e) { if (e instanceof CoworkStreamError) return e.code; throw e; }
  }

  assert(await readClosed({ type: 'delta', text: 'आंशिक' }) === 'AGENT_STREAM_INTERRUPTED', 'partial EOF remains interrupted');
  assert(await readClosed({ type: 'done', reply: ' ' }) === 'AGENT_EMPTY_REPLY', 'empty done remains an error');
  assert(await readClosed({ type: 'done', reply: 42 }) === 'AGENT_EMPTY_REPLY', 'malformed done remains an error');
  assert(await readClosed({ type: 'error', code: 'AGENT_MODEL_LIMIT', message: 'quota' }) === 'AGENT_MODEL_LIMIT', 'provider error code stays visible');
  let expired = 0;
  const auth = new ReadableStream<Uint8Array>({
    start(controller) {
      controller.enqueue(encoder.encode(frame({ type: 'error', code: 'SESSION_EXPIRED', message: 'Authorization required' })));
      controller.close();
    },
  });
  let authCode: string | undefined;
  try {
    await readCompletedStream(auth, { onDelta: () => {}, onSessionExpired: () => { expired++; } });
  } catch (e) {
    if (!(e instanceof CoworkStreamError)) throw e;
    authCode = e.code;
  }
  assert(authCode === 'SESSION_EXPIRED' && expired === 1, 'session-expired event notifies exactly once and keeps stable error code');

  let resets = 0;
  const ping = new ReadableStream<Uint8Array>({
    start(controller) {
      controller.enqueue(encoder.encode(': ping\n\ndata: invalid\n\ndata: null\n\n' + frame({ type: 'heartbeat' }) + frame({ type: 'delta', text: 'ok' }) + frame({ type: 'done', reply: 'ok' })));
      controller.close();
    },
  });
  await readCompletedStream(ping, { onDelta: () => {}, onData: () => { resets++; } });
  assert(resets === 3, 'valid heartbeat, delta and done reset idle timer; ping and invalid payload do not');
}

streamTests().then(() => console.log('\nसभी chat-stream टेस्ट पास हुए।')).catch((error) => {
  console.error(error);
  process.exitCode = 1;
});

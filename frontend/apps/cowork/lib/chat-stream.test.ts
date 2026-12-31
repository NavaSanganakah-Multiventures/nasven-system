// NASVEN Cowork — chat stream (C3) regression tests: शुद्ध TS, कोई DOM/network नहीं.
// Run: npx tsx lib/chat-stream.test.ts  (frontend/apps/cowork से)
import {
  CoworkStreamError,
  MAX_SSE_FRAME_CODE_UNITS,
  SseFrameDecoder,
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
      const decoder = new SseFrameDecoder();
      const a = [...decoder.push(input.slice(0, split))];
      const b = [...decoder.push(input.slice(split), true)];
      assert(
        [...a, ...b].map(sseFramePayload).join('|') === 'one|two' &&
          decoder.remainder() === 'partial' && decoder.scannedCodeUnits <= input.length + 1,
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
const fragmented = new SseFrameDecoder();
for (let i = 0; i < 8192; i++) {
  if ([...fragmented.push('x'.repeat(8))].length) throw new Error('unfinished frame was emitted');
}
assert(fragmented.scannedCodeUnits === 65536 && fragmented.remainder().length === 65536,
  'each delimiter-free code unit scanned once despite 8192 fragments');
assert([...fragmented.push('\r')].length === 0 && [...fragmented.push('')].length === 0 &&
  [...fragmented.push('\n\r')].length === 0 && [...fragmented.push('\n')][0]?.length === 65536 &&
  fragmented.scannedCodeUnits <= 65542, 'split CRLF adds at most one reinspection per split CR; empty chunks do not rescan');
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
      controller.enqueue(encoder.encode(frame({ type: 'error', code: 'SESSION_EXPIRED', message: 'सत्र समाप्त' })));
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

  const provider = new ReadableStream<Uint8Array>({
    start(controller) {
      controller.enqueue(encoder.encode(frame({ type: 'error', code: 'AGENT_MODEL_AUTH', message: 'Authorization rejected by provider' })));
      controller.close();
    },
  });
  let providerError: CoworkStreamError | undefined;
  try { await readCompletedStream(provider, { onDelta: () => {}, onSessionExpired: () => { expired++; } }); }
  catch (e) { if (!(e instanceof CoworkStreamError)) throw e; providerError = e; }
  assert(expired === 1 && providerError?.code === 'AGENT_MODEL_AUTH' &&
    providerError.message === 'Authorization rejected by provider', 'provider wording does not trigger NASVEN logout or erase diagnostic');

  // The worst-case JSON escape expansion of the backend's 200k-code-unit
  // reply is still legitimate. Many valid events may exceed the frame cap.
  const largest = '\u0000'.repeat(200000);
  assert(await readClosed({ type: 'done', reply: largest }) === largest, 'largest escaped server reply fits frame budget');
  let packets = 0;
  const many = frame({ type: 'heartbeat', text: 'x'.repeat(4096) }).repeat(320);
  assert(many.length > MAX_SSE_FRAME_CODE_UNITS, 'test exceeds cap cumulatively');
  const streamWithManyFrames = new ReadableStream<Uint8Array>({
    start(controller) {
      controller.enqueue(encoder.encode(many + frame({ type: 'done', reply: 'ok' }) + 'x'.repeat(MAX_SSE_FRAME_CODE_UNITS + 1)));
      controller.close();
    },
  });
  assert(await readCompletedStream(streamWithManyFrames, { onDelta: () => {}, onData: () => { packets++; } }) === 'ok' &&
    packets === 321, 'frame cap not cumulative and oversized bytes after done ignored');

  let oversizedCancelled = false;
  const oversized = new ReadableStream<Uint8Array>({
    start(controller) {
      controller.enqueue(encoder.encode('data: ' + 'x'.repeat(MAX_SSE_FRAME_CODE_UNITS / 2)));
      controller.enqueue(encoder.encode('x'.repeat(MAX_SSE_FRAME_CODE_UNITS / 2)));
    },
    cancel() { oversizedCancelled = true; },
  });
  let oversizedCode: string | undefined;
  try { await readCompletedStream(oversized, { onDelta: () => {}, onData: () => { throw new Error('unfinished frame emitted'); } }); }
  catch (e) { if (!(e instanceof CoworkStreamError)) throw e; oversizedCode = e.code; }
  assert(oversizedCode === 'AGENT_STREAM_FRAME_TOO_LARGE' && oversizedCancelled && !oversized.locked,
    'unfinished oversized frame fails without EOF and releases reader');

  const mixed = encoder.encode('data: {"type":"delta","text":"नमस्ते"}\r\n\rdata: {"type":"done","reply":"नमस्ते"}\r\r');
  let mixedDelta = '';
  const bytewise = new ReadableStream<Uint8Array>({
    start(controller) { for (const b of mixed) controller.enqueue(Uint8Array.of(b)); controller.close(); },
  });
  assert(await readCompletedStream(bytewise, { onDelta: (text) => { mixedDelta += text; } }) === 'नमस्ते' && mixedDelta === 'नमस्ते',
    'bytewise UTF-8 fragmentation, CRLF/mixed separators and trailing CR at EOF');
  const noDelimiter = new ReadableStream<Uint8Array>({
    start(controller) { controller.enqueue(encoder.encode('data: {"type":"done","reply":"ok"}')); controller.close(); },
  });
  assert(await readCompletedStream(noDelimiter, { onDelta: () => {} }) === 'ok', 'valid EOF tail compatibility preserved');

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

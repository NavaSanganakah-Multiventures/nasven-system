// NASVEN Cowork — chat stream (C3) regression tests: शुद्ध TS, कोई DOM/network नहीं.
// Run: npx tsx lib/chat-stream.test.ts  (frontend/apps/cowork से)
import {
  CoworkStreamError,
  drainSseFrames,
  shouldAutoFallback,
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

// 2. ping comment frame payload नहीं है; multi-line data जुड़ता है
assert(sseFramePayload(': ping') === null, 'ping comment का payload null है (timer reset नहीं)');
assert(
  sseFramePayload('data: {"a":\ndata: 1}') === '{"a":\n1}',
  'multi-line data payload एक JSON में जुड़ता है'
);

// 3. C3: स्वीकृत stream के बाद कभी auto-fallback नहीं (duplicate run / double billing)
assert(
  shouldAutoFallback({ accepted: true, streamedText: '', aborted: false }) === false,
  'accepted stream पर fallback नहीं'
);
assert(
  shouldAutoFallback({ accepted: false, streamedText: 'आंशिक', aborted: false }) === false,
  'आंशिक उत्तर आ चुका हो तो fallback नहीं'
);
assert(
  shouldAutoFallback({ accepted: false, streamedText: '', aborted: true }) === false,
  'abort/timeout पर fallback नहीं (upstream run बिल हो सकता है)'
);
assert(
  shouldAutoFallback({ accepted: false, streamedText: '', aborted: false }) === true,
  'pre-accept (कोई byte/event नहीं) पर ही fallback संभव है'
);

// 4. CoworkStreamError acceptance + code साथ रखता है
const truncated = new CoworkStreamError('टूटी स्ट्रीम', { accepted: true, code: 'AGENT_TIMEOUT' });
assert(truncated.accepted && truncated.code === 'AGENT_TIMEOUT', 'error में accepted/code महफ़ूज़ हैं');

console.log('\nसभी chat-stream टेस्ट पास हुए।');

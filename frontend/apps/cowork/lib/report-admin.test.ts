// NASVEN Cowork — Report to Admin (सुरक्षित mailto) regression tests: शुद्ध TS, कोई DOM/network नहीं।
// Run: npx tsx lib/report-admin.test.ts  (frontend/apps/cowork से)
import { ADMIN_REPORT_TO, buildAdminReportMailto, newCorrelationId } from './report-admin';

function assert(condition: boolean, message: string): void {
  if (!condition) {
    throw new Error(`FAIL: ${message}`);
  }
  console.log(`[PASS] ${message}`);
}

const mailto = buildAdminReportMailto({
  errorCode: 'AGENT_TIMEOUT',
  provider: 'groq',
  model: 'llama-3.3-70b-versatile',
  conversationId: '11111111-2222-3333-4444-555555555555',
  occurredAt: new Date('2026-12-25T10:00:00.000Z'),
  correlationId: 'corr-test-1234',
});

assert(mailto.startsWith(`mailto:${ADMIN_REPORT_TO}?`), 'recipient निर्धारित admin contact ही है');
const decoded = decodeURIComponent(mailto);
assert(decoded.includes('त्रुटि कोड: AGENT_TIMEOUT'), 'error code रिपोर्ट में है');
assert(decoded.includes('2026-12-25T10:00:00.000Z'), 'समय रिपोर्ट में है');
assert(decoded.includes('AI प्रदाता: groq'), 'provider पहचान रिपोर्ट में है');
assert(decoded.includes('correlation: corr-test-1234'), 'correlation reference रिपोर्ट में है');

// सुरक्षा: chat content / keys / tokens / stack कभी builder के input में ही नहीं हैं;
// दुर्भावनापूर्ण field values भी single-line में sanitized होती हैं।
const hostile = buildAdminReportMailto({
  errorCode: 'X\nBcc: attacker@example.com',
  provider: 'groq\r\nAuthorization: Bearer SECRET_SENTINEL',
  model: 'm '.repeat(100),
  conversationId: null,
  occurredAt: new Date('2026-12-25T10:00:00.000Z'),
  correlationId: 'corr-2',
});
const hostileDecoded = decodeURIComponent(hostile);
const hostileBody = hostileDecoded.split('&body=')[1] ?? '';
const hostileLines = hostileBody.split('\n');
const allowedPrefixes = ['त्रुटि कोड:', 'समय:', 'AI प्रदाता:', 'मॉडल:', 'वार्तालाप आईडी:', 'correlation:'];
assert(
  hostileLines.every((line) => allowedPrefixes.some((p) => line.startsWith(p))),
  'हर body line अनुमत label से शुरू होती है — newline injection कोई नई line/header नहीं बनाता'
);
assert(!hostileDecoded.includes('stack'), 'stack trace रिपोर्ट में नहीं है');
assert(hostileLines.length <= 6, 'body lines सीमित हैं (code/समय/provider/model/वार्तालाप/correlation)');

const minimal = buildAdminReportMailto({
  errorCode: null,
  occurredAt: new Date('2026-12-25T10:00:00.000Z'),
  correlationId: 'corr-min',
});
assert(decodeURIComponent(minimal).includes('त्रुटि कोड: UNKNOWN'), 'code न हो तो UNKNOWN लिखा जाता है, अनुमान नहीं');

// UUID उपलब्ध न हो तो भी correlation id बनता है (guarded fallback)
{
  const original = globalThis.crypto.randomUUID;
  let stubbed = false;
  try {
    Object.defineProperty(globalThis.crypto, 'randomUUID', { value: undefined, configurable: true });
    stubbed = globalThis.crypto.randomUUID === undefined;
  } catch {
    stubbed = false;
  }
  try {
    const id = newCorrelationId();
    assert(typeof id === 'string' && id.length > 0, 'correlation id हमेशा बनता है');
    if (stubbed) assert(id.startsWith('report-'), 'randomUUID अनुपलब्ध होने पर guarded fallback चलता है');
  } finally {
    try {
      Object.defineProperty(globalThis.crypto, 'randomUUID', { value: original, configurable: true });
    } catch {
      /* test environment may lock the property; process-local anyway */
    }
  }
}

console.log('\nसभी report-admin टेस्ट पास हुए।');

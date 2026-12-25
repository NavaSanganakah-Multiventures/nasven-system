// NASVEN Cowork report draft regression tests: no DOM, server, or actual mail.
import { readFileSync } from 'node:fs';
import { ADMIN_REPORT_TO, buildAdminReportMailto, captureAdminReport, newCorrelationId } from './report-admin';

function assert(condition: boolean, message: string): void {
  if (!condition) throw new Error(`FAIL: ${message}`);
  console.log(`[PASS] ${message}`);
}
const at = new Date('2026-12-25T10:00:00.000Z');
const security = readFileSync(new URL('../public/.well-known/security.txt', import.meta.url), 'utf8');
assert(security.split(/\r?\n/).includes(`Contact: mailto:${ADMIN_REPORT_TO}`), 'recipient matches repository-published security contact');

const snapshot = captureAdminReport({ code: 'AGENT_TIMEOUT', message: 'sensitive chat sentinel', stack: 'sensitive stack sentinel' }, 'groq', 'llama-3.3-70b-versatile', '11111111-2222-3333-4444-555555555555', 'server-test-1234', at);
const mailto = buildAdminReportMailto(snapshot);
const url = new URL(mailto);
const body = url.searchParams.get('body') ?? '';
assert(url.pathname === ADMIN_REPORT_TO, 'fixed recipient');
assert([...url.searchParams.keys()].sort().join(',') === 'body,subject', 'exact allowed mailto parameters');
assert(body === [
  'त्रुटि कोड: AGENT_TIMEOUT', 'समय: 2026-12-25T10:00:00.000Z', 'चुना AI प्रदाता: groq',
  'चुना मॉडल: llama-3.3-70b-versatile', 'वार्तालाप आईडी: 11111111-2222-3333-4444-555555555555',
  'server request ID: server-test-1234',
].join('\n'), 'exact report body includes only six allowed fields and no raw error/stack');
assert(!mailto.includes('sentinel'), 'secret-like error text and stack are never copied');
assert(snapshot.referenceKind === 'server', 'actual response request identifier labeled server');

const local = captureAdminReport({code: 'AGENT_STREAM_INTERRUPTED'}, undefined, undefined, 'conversation-A', null, at);
const localBody = new URL(buildAdminReportMailto(local)).searchParams.get('body') ?? '';
assert(local.referenceKind === 'local' && localBody.includes('local reference (केवल इस सत्र में):'), 'absent response id is explicitly local only');
assert(localBody.includes('वार्तालाप आईडी: conversation-A'), 'conversation captured at failure, not current render');
assert(!localBody.includes('चुना AI प्रदाता:') && !localBody.includes('चुना मॉडल:'), 'implicit selection not presented as actual provider/model');
assert(buildAdminReportMailto(local) === buildAdminReportMailto(local), 'rerender does not change report reference/time');
const fallback = captureAdminReport({ code: null, requestId: 'header-id' }, undefined, undefined, null, null, at);
assert(fallback.errorCode === 'UNKNOWN' && fallback.referenceKind === 'server' && fallback.correlationId === 'header-id', 'structured HTTP error reference preserved; absent code unknown');
assert(captureAdminReport({ name: 'AbortError' }, null, null, null, null, at).errorCode === 'AGENT_REQUEST_ABORTED', 'aborted request reported without falsely claiming provider timeout');

const invalid = buildAdminReportMailto({ errorCode: 'invalid value', provider: 'invalid provider', model: 'model with spaces', conversationId: 'bad id', occurredAt: at, correlationId: 'bad id', referenceKind: 'local' });
const invalidUrl = new URL(invalid);
assert(invalidUrl.searchParams.get('body') === 'त्रुटि कोड: UNKNOWN\nसमय: 2026-12-25T10:00:00.000Z\nlocal reference (केवल इस सत्र में): unavailable', 'invalid metadata omitted or unknown, exact allowed body');
assert(invalidUrl.pathname === ADMIN_REPORT_TO, 'invalid metadata cannot change recipient');

const original = globalThis.crypto.randomUUID;
try {
  Object.defineProperty(globalThis.crypto, 'randomUUID', { value: undefined, configurable: true });
  assert(/^report-[0-9a-f]{32}$/.test(newCorrelationId()), 'UUID absence uses Web Crypto secure random bytes');
} finally {
  Object.defineProperty(globalThis.crypto, 'randomUUID', { value: original, configurable: true });
}
console.log('\nसभी report-admin टेस्ट पास हुए।');

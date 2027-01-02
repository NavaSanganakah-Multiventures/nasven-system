/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Cowork workspace smoke test (no network, no database):
 * 1. /api/v1/cowork/* is mounted and rejects anonymous calls (single login).
 * 2. graphForSkills maps skill-carrying agents to skill_agent.
 * 3. extractReplyText reads string and block-form AI messages.
 * 4. validateContent accepts text and image blocks, rejects junk.
 */

import { app } from '../services/core-api/src/index';
import { Hono } from 'hono';
import { CryptoEngine } from '../services/core-api/src/core/security/crypto';
import { CoworkConnectorsController } from '../services/core-api/src/modules/cowork/cowork-connectors.controller';
import { streamConversationMessage, type CoworkStreamEvent } from '../services/core-api/src/modules/cowork/cowork-stream';
import { invalidateAssistant, sendConversationMessage, type ChatContent } from '../services/core-api/src/modules/cowork/cowork-langgraph';
import { aiProviderOverride, CoworkConversationsController } from '../services/core-api/src/modules/cowork/cowork-conversations.controller';
import {
  extractReplyText,
  graphForSkills,
} from '../services/core-api/src/modules/cowork/cowork.service';
import {
  fetchThreadMessagesDetailed,
  lastConversationalMatchesUserContent,
  messageContentText,
  threadMessagesForClient,
} from '../services/core-api/src/modules/cowork/cowork-thread';
import type { CoworkConversationRow } from '../services/core-api/src/modules/cowork/cowork.types';
import {
  approvalDecideOutcome,
  executeApproval,
  validateApprovalPayload,
} from '../services/core-api/src/modules/cowork/cowork-approvals.service';
import type { ApprovalRow } from '../services/core-api/src/modules/cowork/cowork-approvals.service';
import { zohoScopesSatisfied } from '../services/core-api/src/modules/cowork/cowork-zoho-modules';
import {
  mapGithubRuns,
  mapGithubWorkflows,
  parseGithubRepoTarget,
  validateGithubDispatchPayload,
} from '../services/core-api/src/modules/cowork/cowork-github-actions';
import { CoworkError, VALID_GRAPHS } from '../services/core-api/src/modules/cowork/cowork.types';
import type { CoworkMcpServerRow } from '../services/core-api/src/modules/cowork/cowork.types';
import { listMcpTools } from '../services/core-api/src/modules/cowork/cowork-mcp';
import { validateContent } from '../services/core-api/src/modules/cowork/cowork-validate';
import {
  cronExpressionValid,
  cronMatches,
  cronMinIntervalOk,
  isScheduleDue,
} from '../services/core-api/src/modules/cowork/cowork-cron';
import { formatUserSkillsContext } from '../services/core-api/src/modules/cowork/cowork-skills.service';
import { fail, oauthStateCookie, optionalString } from '../services/core-api/src/modules/cowork/cowork-http';
import { discoveryUrls, pkceChallenge, refreshOAuthTokens } from '../services/core-api/src/modules/cowork/cowork-mcp-oauth';
import { createHash } from 'node:crypto';
import { buildMoreConnectorAuthorizeUrl, moreConnectorConfigured } from '../services/core-api/src/modules/cowork/cowork-more-connectors';
import {
  formatKnowledgeContext,
  formatMentionContext,
  parseChatMentions,
} from '../services/core-api/src/modules/cowork/cowork-chat-context';
import {
  detectZohoOrgIdFromText,
  hasZohoOrgContext,
  looksLikeZohoBooksQuestion,
} from '../services/core-api/src/modules/cowork/cowork-zoho-reads';
import {
  detectPlainTextMentions,
  withPlainTextMentions,
} from '../services/core-api/src/modules/cowork/cowork-plain-mentions';
import { CHAT_REPLY_USAGE_SCOPE, extractUsageFromMessages, getMyUsage } from '../services/core-api/src/modules/cowork/cowork-usage.service';
import { classifyLanggraphRunError, hasLanggraphWaitError, readAssistantStreamText, readLanggraphSseFrame } from '../services/core-api/src/modules/cowork/cowork-reply-text';
import { createCoworkRunDeadline } from '../services/core-api/src/modules/cowork/cowork-run-deadline';
import { CoworkScheduler } from '../services/core-api/src/modules/cowork/cowork-scheduler';
import { invalidateAssistant as invalidateScheduledAssistant } from '../services/core-api/src/modules/cowork/cowork-langgraph';
import { integrations } from '../services/core-api/src/core/config/env.integrations';
import {
  buildZohoAuthorizeUrl,
  exchangeZohoCode,
  deleteZohoConnection,
  publicConnectionView,
  type ConnectionRow,
  getZohoConnection,
  upsertZohoConnection,
  zohoBooksConfigured,
  ZOHO_BOOKS_SCOPE,
} from '../services/core-api/src/modules/cowork/cowork-connectors';
import {
  ZOHO_BOOKS_MODULES,
  getZohoAccessToken,
  zohoBooksGetJson,
  isZohoBooksModule,
  saveZohoOrgId,
} from '../services/core-api/src/modules/cowork/cowork-zoho';
import { zohoBooksWriteJson, zohoBooksGetBinary } from '../services/core-api/src/modules/cowork/cowork-zoho-write';
import { parseZohoOrganizations, pickSingleZohoOrgId } from '../services/core-api/src/modules/cowork/cowork-zoho-org';
import {
  AI_PROVIDERS,
  AI_PROVIDER_DEFAULTS,
  AI_PROVIDER_LOCATION_RE,
  isAiProvider,
  maskApiKey,
  providerHeaders,
  selectProviderRow,
  resolveProviderChoice,
  resolveUserAiProvider,
} from '../services/core-api/src/modules/cowork/cowork-ai';
import type { AiProviderRow } from '../services/core-api/src/modules/cowork/cowork-ai';
import { db } from '../services/core-api/src/core/db/pool';
import { safeIntegrationUrl } from '../services/core-api/src/modules/cowork/cowork-integration-secrets';
import {
  probeFailureForNetwork,
  probeFailureForStatus,
  probeProvider,
} from '../services/core-api/src/modules/cowork/cowork-ai-probe';
import {
  assertProviderDefaultEnabled,
  resolveProviderDefault,
  resolveSavedProviderField,
  resolveTestProviderConfig,
} from '../services/core-api/src/modules/cowork/cowork-ai-provider-config';
import {
  assertPublicHttpsUrl,
  documentsFromJson,
  resolvePath,
} from '../services/core-api/src/modules/cowork/cowork-document-import';
import { resolvePinnedPublicUrl, fetchPinnedHttps } from '../services/core-api/src/modules/cowork/cowork-document-ssrf';
import { setPinnedHttpAdapter } from '../services/core-api/src/core/adapters/pinned-http';
import type { PinnedHttpAdapter } from '../services/core-api/src/core/adapters/pinned-http';
import { WorkersPinnedHttpAdapter } from '../services/core-api/src/core/adapters/pinned-http/pinned-http.workers';
import { sseRpc } from '../services/core-api/src/modules/cowork/cowork-mcp-sse';

let passed = 0;
let failed = 0;

function assert(condition: boolean, testName: string, detail?: string) {
  if (condition) {
    console.log(`[PASS] ${testName}`);
    passed++;
  } else {
    console.error(`[FAIL] ${testName} - ${detail || 'Assertion failed'}`);
    failed++;
  }
}

async function run() {
// 1. Routes mounted + auth required
const statusRes = await app.request('/api/v1/cowork/status');
assert(statusRes.status === 401, 'cowork status requires login', `got ${statusRes.status}`);

const meRes = await app.request('/api/v1/cowork/me');
assert(meRes.status === 401, 'cowork me requires login', `got ${meRes.status}`);

const agentsRes = await app.request('/api/v1/cowork/agents');
assert(agentsRes.status === 401, 'cowork agents requires login', `got ${agentsRes.status}`);

const postRes = await app.request('/api/v1/cowork/conversations', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({}),
});
assert(postRes.status === 401, 'cowork create conversation requires login', `got ${postRes.status}`);

// 2. Graph routing rule
assert(graphForSkills([]) === 'chat_agent', 'no skills -> chat_agent');
assert(graphForSkills(['skill-1']) === 'skill_agent', 'skills -> skill_agent');
assert(VALID_GRAPHS.includes('skill_agent'), 'skill_agent is a valid graph');

// 3. Reply extraction
assert(
  extractReplyText([{ type: 'human', content: 'hi' }, { type: 'ai', content: 'नमस्ते' }]) === 'नमस्ते',
  'extractReplyText string form'
);
assert(
  extractReplyText([{ type: 'ai', content: [{ type: 'text', text: 'a' }, { type: 'text', text: 'b' }] }]) === 'ab',
  'extractReplyText block form'
);
assert(extractReplyText([]) === '', 'extractReplyText empty');
// M8: wait path uses the same assistant recognition as the stream path,
// and the latest assistant message is authoritative — an empty latest
// reply must not resurrect the previous turn's answer.
assert(
  extractReplyText([{ type: 'ai', content: 'पुराना उत्तर' }, { type: 'ai', content: '' }]) === '',
  'wait path: empty latest AI reply returns empty, not previous turn (M8)'
);
assert(extractReplyText([{ type: 'ai', content: 'पुराना उत्तर' }, { type: 'ai', content: '  \n\t' }]) === '',
  'wait path: whitespace-only latest reply never returns old answer');
assert(extractReplyText([{ type: 'ai', content: [{ type: 'text', text: '   ' }] }]) === '',
  'wait path: whitespace-only block reply is empty');
assert(extractReplyText([{ type: 'ai', content: '  उत्तर  ' }]) === '  उत्तर  ',
  'wait path: meaningful reply retains intentional spacing');

assert(
  extractReplyText([{ type: 'ai', role: 'user', content: 'गलत पहचान' }]) === '',
  'wait path: {type:ai, role:user} is not an assistant reply (M8)'
);
assert(
  extractReplyText([{ type: 'ai', content: 'सही उत्तर' }, { type: 'human', role: 'assistant', content: 'गलत पहचान' }]) === 'सही उत्तर',
  'wait path: {type:human, role:assistant} is not an assistant reply (M8)'
);
assert(
  extractReplyText([{ type: 'ai', content: [{ type: 'image', text: 'IGNORE' }, { type: 'text', text: 'दिखने वाला' }] }]) === 'दिखने वाला',
  'wait path: non-text blocks never join the reply (M8)'
);
assert(
  extractReplyText([{ role: 'assistant', content: 'role रूप' }]) === 'role रूप',
  'wait path: role-only assistant form still recognized (M8)'
);
assert(readAssistantStreamText({ type: 'ai', content: 'नमस्ते' }) === 'नमस्ते',
  'stream recognizes LangGraph AI text');
assert(readAssistantStreamText({ type: 'ai', role: 'ai', content: 'AI' }) === 'AI',
  'stream recognizes LangGraph AI role');
assert(readAssistantStreamText({ role: 'assistant', content: 'नमस्ते' }) === 'नमस्ते',
  'stream recognizes assistant-role text accepted by wait parser');
assert(readAssistantStreamText({ role: 'assistant', content: [
  { type: 'text', text: 'a ' }, { type: 'text', text: 'b' },
  { type: 'reasoning', text: 'not visible' },
] }) === 'a b', 'stream recognizes assistant text blocks without non-text blocks');
assert(readAssistantStreamText({ type: 'ai', content: ' ' }) === ' ',
  'stream preserves partial text whitespace');
assert(readAssistantStreamText({ type: 'tool', content: 'tool output' }) === '',
  'stream ignores tool messages');
assert(readAssistantStreamText({ type: 'human', role: 'assistant', content: 'not a reply' }) === '',
  'stream ignores inconsistent non-assistant message');
assert(readAssistantStreamText({ role: 'user', content: 'input' }) === '',
  'stream ignores user messages');
assert(readAssistantStreamText({ type: 'ai', content: [] }) === '',
  'stream never invents an empty reply');
assert(readLanggraphSseFrame('event: error\ndata: {"error":"provider failure"}').event === 'error',
  'stream distinguishes a terminal error frame from empty text');

// H3: history-load failure is flagged stale, never presented as empty chat
{
  const noThread = { langgraph_thread_id: null } as CoworkConversationRow;
  const fresh = await fetchThreadMessagesDetailed(noThread);
  assert(fresh.stale === false && fresh.messages.length === 0, 'no upstream thread yet -> empty is truthful, not stale (H3)');

  const withThread = { langgraph_thread_id: 'synthetic-thread' } as CoworkConversationRow;
  const prevBase = process.env.COWORK_LANGGRAPH_URL;
  const originalFetch = globalThis.fetch;
  try {
    delete process.env.COWORK_LANGGRAPH_URL;
    const unconfigured = await fetchThreadMessagesDetailed(withThread);
    assert(unconfigured.stale === true && unconfigured.messages.length === 0, 'LangGraph unconfigured -> stale, not empty (H3)');

    process.env.COWORK_LANGGRAPH_URL = 'http://synthetic.invalid';
    globalThis.fetch = (async () => ({ ok: false, status: 500, json: async () => ({}) })) as unknown as typeof fetch;
    const upstreamError = await fetchThreadMessagesDetailed(withThread);
    assert(upstreamError.stale === true && upstreamError.staleReason === 'unavailable', 'upstream HTTP 500 -> stale/unavailable (H3)');

    globalThis.fetch = (async () => ({ ok: false, status: 404, json: async () => ({}) })) as unknown as typeof fetch;
    const goneThread = await fetchThreadMessagesDetailed(withThread);
    assert(goneThread.stale === true && goneThread.staleReason === 'gone', 'upstream HTTP 404 -> stale/gone, retry cannot restore (H3 review)');

    globalThis.fetch = (async () => { throw new TypeError('fetch failed'); }) as unknown as typeof fetch;
    const networkError = await fetchThreadMessagesDetailed(withThread);
    assert(networkError.stale === true, 'network failure -> stale (H3)');

    globalThis.fetch = (async () => ({
      ok: true,
      status: 200,
      json: async () => ({ values: { messages: [{ type: 'human', content: 'hi' }] } }),
    })) as unknown as typeof fetch;
    const loaded = await fetchThreadMessagesDetailed(withThread);
    assert(loaded.stale === false && loaded.staleReason === null && loaded.messages.length === 1, 'successful load -> not stale, messages present (H3)');
    for (const payload of [{ values: { messages: 'oops' } }, { messages: null }, [], {}]) {
      globalThis.fetch = (async () => ({ ok: true, status: 200, json: async () => payload })) as unknown as typeof fetch;
      const malformed = await fetchThreadMessagesDetailed(withThread);
      assert(malformed.stale && malformed.staleReason === 'unavailable' && malformed.messages.length === 0,
        'malformed state payload cannot look like an empty loaded thread (H3)');
    }
    globalThis.fetch = (async () => ({ ok: true, status: 200, json: async () => ({ values: { messages: [] } }) })) as unknown as typeof fetch;
    const empty = await fetchThreadMessagesDetailed(withThread);
    assert(!empty.stale && empty.messages.length === 0, 'explicit empty history is not stale (H3)');

  } finally {
    globalThis.fetch = originalFetch;
    if (prevBase === undefined) delete process.env.COWORK_LANGGRAPH_URL;
    else process.env.COWORK_LANGGRAPH_URL = prevBase;
  }
}
assert(readLanggraphSseFrame('event: error\r\ndata: {}').event === 'error',
  'stream recognizes error frames with CRLF');
const normalFrame = readLanggraphSseFrame('event: messages\ndata: [\ndata: {"type":"ai","content":"ok"}\ndata: ]');
assert(normalFrame.event === 'messages' && readAssistantStreamText(JSON.parse(normalFrame.data)[0]) === 'ok',
  'stream joins multiline message data');
assert(readLanggraphSseFrame(': ping\ndata: {"event":"error"}').event === '',
  'stream ignores error words inside data or comments');
assert(hasLanggraphWaitError({ __error__: { error: 'provider failure' }, messages: [] }),
  'wait recognizes a reported run failure before reply extraction');
assert(!hasLanggraphWaitError({ messages: [{ content: '__error__' }] }) &&
  !hasLanggraphWaitError({ __error__: null }) && !hasLanggraphWaitError(null),
  'wait does not mistake ordinary messages or absent errors for a failed run');
// Error payloads are untrusted. Exact class names map to fixed diagnostics only.
const modelFailures: Array<[string, string]> = [
  ['AuthenticationError', 'AGENT_MODEL_AUTH'], ['ModelAuthenticationError', 'AGENT_MODEL_AUTH'],
  ['PermissionDeniedError', 'AGENT_MODEL_PERMISSION'], ['ModelPermissionDeniedError', 'AGENT_MODEL_PERMISSION'],
  ['RateLimitError', 'AGENT_MODEL_LIMIT'], ['ModelRateLimitError', 'AGENT_MODEL_LIMIT'],
  ['NotFoundError', 'AGENT_MODEL_NOT_FOUND'], ['ModelNotFoundError', 'AGENT_MODEL_NOT_FOUND'],
  ['BadRequestError', 'AGENT_MODEL_REQUEST'], ['ModelInvalidRequestError', 'AGENT_MODEL_REQUEST'],
  ['ContextOverflowError', 'AGENT_MODEL_REQUEST'], ['UnprocessableEntityError', 'AGENT_MODEL_REQUEST'],
  ['APITimeoutError', 'AGENT_MODEL_TIMEOUT'],
  ['ModelTimeoutError', 'AGENT_MODEL_TIMEOUT'], ['APIConnectionError', 'AGENT_MODEL_CONNECTION'],
  ['ModelConnectionError', 'AGENT_MODEL_CONNECTION'], ['APIError', 'AGENT_MODEL_UPSTREAM'],
  ['ModelAPIError', 'AGENT_MODEL_UPSTREAM'], ['APIStatusError', 'AGENT_MODEL_UPSTREAM'],
  ['InternalServerError', 'AGENT_MODEL_UPSTREAM'],
  ['IncompleteStreamError', 'AGENT_MODEL_UPSTREAM'],
];
for (const [error, code] of modelFailures) {
  const payload = { error, message: 'PRIVATE_PROVIDER_SENTINEL' };
  const wait = classifyLanggraphRunError(payload);
  const stream = classifyLanggraphRunError(JSON.stringify(payload));
  assert(wait.code === code && stream.code === code, 'same safe error category for wait and stream: ' + error);
  assert(wait.message === stream.message && !stream.message.includes('PRIVATE_PROVIDER_SENTINEL'), 'raw provider message is not exposed: ' + error);
  assert(classifyLanggraphRunError(error).code === code && classifyLanggraphRunError(JSON.stringify(error)).code === code,
    'bare and JSON-string names map only to the same allowlisted category: ' + error);
}
for (const invalid of [null, [], {}, { error: 'UnknownError' }, { error: 'RateLimitError: details' },
  { error: { name: 'RateLimitError' } }, 'not-json', 'RateLimitError: PRIVATE_PROVIDER_SENTINEL',
  ' RateLimitError ', JSON.stringify('RateLimitError: PRIVATE_PROVIDER_SENTINEL'), 'x'.repeat(65_537)]) {
  assert(classifyLanggraphRunError(invalid).code === 'AGENT_RUN_FAILED', 'unknown/malformed provider error stays generic');
}

const stalled = createCoworkRunDeadline(10);
try {
  assert(await stalled.wait(Promise.resolve('headers')) === 'headers', 'deadline remains active after headers');
  const reader = new ReadableStream<Uint8Array>({ start() { /* upstream never emits */ } }).getReader();
  const timedOut = await stalled.wait(reader.read()).then(() => '', e => (e as { code: string }).code);
  assert(timedOut === 'AGENT_TIMEOUT' && stalled.signal.aborted, 'stalled body rejects at original deadline');
  await reader.cancel();
  reader.releaseLock();
} finally { stalled.dispose(); }
const cancelledParent = new AbortController();
cancelledParent.abort();
const cancelled = createCoworkRunDeadline(1000, cancelledParent.signal);
try {
  const code = await cancelled.wait(new Promise<never>(() => undefined)).then(() => '', e => (e as { code: string }).code);
  assert(code === 'AGENT_CANCELLED', 'already-aborted request cannot wait indefinitely');
} finally { cancelled.dispose(); }
const parent = new AbortController();
const activeDeadline = createCoworkRunDeadline(1000, parent.signal);
try {
  const read = activeDeadline.wait(new Promise<never>(() => undefined));
  parent.abort();
  assert(await read.then(() => '', e => (e as { code: string }).code) === 'AGENT_CANCELLED', 'client cancellation releases stalled read');
} finally { activeDeadline.dispose(); }
const completed = createCoworkRunDeadline(10);
completed.dispose();
await new Promise(resolve => setTimeout(resolve, 20));
assert(!completed.signal.aborted, 'completed deadline clears timer');
for (const invalid of [0, -1, NaN, Infinity, 1.5, 2_147_483_648]) {
  let rejected = false;
  try { createCoworkRunDeadline(invalid); } catch (e) { rejected = e instanceof RangeError; }
  assert(rejected, `invalid deadline ${invalid} is rejected`);
}
const network = createCoworkRunDeadline(1000);
try {
  const dns = await network.wait(Promise.reject(new Error('synthetic private detail', { cause: { code: 'ENOTFOUND' } }))).then(() => null, e => e as { code: string; message: string });
  assert(dns?.code === 'AGENT_DNS_ERROR' && !dns.message.includes('synthetic private detail'), 'DNS failure keeps a safe category without raw details');
  assert(network.failure(new Error('synthetic', { cause: { code: 'ECONNREFUSED' } })).code === 'AGENT_CONNECTION_ERROR', 'connection refusal has a distinct safe code');
  assert(network.failure(new Error('synthetic', { cause: { code: 'UND_ERR_CONNECT_TIMEOUT' } })).code === 'AGENT_CONNECTION_TIMEOUT', 'connection timeout differs from run deadline');
  assert(network.failure(new Error('synthetic private detail')).code === 'AGENT_UNAVAILABLE', 'unknown network failure remains sanitized');
  const direct = await network.wait(Promise.reject(Object.assign(new Error('synthetic body read'), { code: 'ECONNRESET' }))).then(() => '', e => (e as { code: string }).code);
  assert(direct === 'AGENT_CONNECTION_ERROR', 'direct body-read code retains connection category');
  assert(network.failure(new Error('synthetic outer', { cause: { cause: { code: 'ETIMEDOUT' } } })).code === 'AGENT_CONNECTION_TIMEOUT', 'nested cause code retains timeout category');
  const cycle: { cause?: unknown } = {};
  cycle.cause = cycle;
  assert(network.failure(cycle).code === 'AGENT_UNAVAILABLE', 'cyclic unknown causes are bounded and sanitized');
} finally { network.dispose(); }




// 3b. Thread messages for client: system/tool plumbing never renders as chat.
assert(
  JSON.stringify(threadMessagesForClient([
    { type: 'system', content: 'agent prompt' },
    { type: 'human', content: 'नमस्ते' },
    { type: 'system', content: '[Zoho Books (live)] गुप्त संदर्भ' },
    { type: 'ai', content: 'उत्तर' },
    { type: 'tool', content: 'tool output' },
    { type: 'ai', content: '   ' },
  ])) === JSON.stringify([{ role: 'user', text: 'नमस्ते' }, { role: 'assistant', text: 'उत्तर' }]),
  'threadMessagesForClient drops system/tool and maps human/ai'
);
assert(threadMessagesForClient(null).length === 0, 'threadMessagesForClient non-array -> empty');
assert(
  threadMessagesForClient([{ role: 'system', content: 'x' }, { role: 'assistant', content: [{ type: 'text', text: 'hi' }] }]).length === 1,
  'threadMessagesForClient handles role-form messages'
);
assert(
  JSON.stringify(threadMessagesForClient([
    { type: 'human', content: 'same' },
    { type: 'human', content: 'same' },
    { type: 'ai', content: 'ok' },
    { type: 'human', content: 'same' },
  ])) === JSON.stringify([
    { role: 'user', text: 'same' },
    { role: 'assistant', text: 'ok' },
    { role: 'user', text: 'same' },
  ]),
  'threadMessagesForClient collapses consecutive duplicate user turns only'
);
assert(messageContentText([{ type: 'text', text: 'a' }, { type: 'image' }, { type: 'text', text: 'b' }]) === 'ab', 'messageContentText joins text blocks');
assert(lastConversationalMatchesUserContent([{ type: 'human', content: 'hi' }, { type: 'system', content: 'ctx' }], 'hi') === true, 'dedupe: trailing human (system ignored) matches');
assert(lastConversationalMatchesUserContent([{ type: 'human', content: 'hi' }, { type: 'ai', content: 'yo' }], 'hi') === false, 'dedupe: ai turn after human means no duplicate');
assert(lastConversationalMatchesUserContent([{ type: 'human', content: 'bye' }], 'hi') === false, 'dedupe: different text no match');
assert(lastConversationalMatchesUserContent([], 'hi') === false && lastConversationalMatchesUserContent(null, 'hi') === false, 'dedupe: empty/non-array -> false');

// Attachment identity + recovery use real wait/stream paths with synthetic IO.
{
  const prompt = 'इस छवि में क्या है, बताओ।';
  const image = (data: string) => [{ type: 'text', text: prompt }, { type: 'image', mimeType: 'image/jpeg', data }];
  const a = image('/9j/abc='), b = image('/9j/def=');
  const normalizedA = [{ type: 'text', text: prompt }, { type: 'image_url', image_url: { url: 'data:image/jpeg;base64,/9j/abc=' } }];
  const remote = [{ type: 'text', text: prompt }, { type: 'image_url', image_url: { url: 'https://synthetic.invalid/image' } }];
  const human = (content: unknown) => ({ type: 'human', content });
  assert(!lastConversationalMatchesUserContent([human(a)], b), 'same caption with distinct attachments is a new turn');
  assert(lastConversationalMatchesUserContent([human(normalizedA)], a), 'same image and text across known block forms matches retry');
  assert(lastConversationalMatchesUserContent([human(a.slice(1))], a.slice(1)), 'attachment-only same image matches retry');
  assert(!lastConversationalMatchesUserContent([human(a)], prompt), 'text-only retry is not identical to an image turn');
  assert(!lastConversationalMatchesUserContent([human(remote)], remote), 'unverified external image reference cannot prove duplicate');
  const mapped = threadMessagesForClient([human(a), human(normalizedA), human(b), human(b.slice(1))]);
  assert(JSON.stringify(mapped) === JSON.stringify([{ role: 'user', text: prompt }, { role: 'user', text: prompt }, { role: 'user', text: '[छवि]' }]), 'history keeps distinct attachments, collapses exact retry and exposes no image data');

  const originalFetch = globalThis.fetch, originalQuery = db.query;
  const keys = ['COWORK_LANGGRAPH_URL', 'COWORK_LANGGRAPH_SECRET', 'LOCAL_AI_TOKEN'] as const;
  const oldEnv = keys.map(key => process.env[key]);
  process.env.COWORK_LANGGRAPH_URL = 'http://synthetic.invalid';
  process.env.COWORK_LANGGRAPH_SECRET = 'synthetic-test-secret';
  process.env.LOCAL_AI_TOKEN = '';
  const uid = 'synthetic-turn-user', cid = 'synthetic-turn-chat';
  let currentThread: string | null = 'old-thread';
  let history: unknown = normalizedA;
  let oldStatus: number | 'network' = 200, retryStatus = 200, stateStatus = 200;
  let rotateAssistant = false, assistantSearches = 0, threadCreates = 0;
  let observedThread: string | null = null;
  let requests: Array<{ thread: string; assistant: string; provider: string | null; messages: Array<{ role: string; content: unknown }> }> = [];
  db.query = (async (sql: string, params: unknown[] = []) => {
    if (!params.includes(uid)) throw new Error('unexpected fixture user');
    let rows: unknown[] = [];
    if (sql.includes('FROM cowork_knowledge_bases')) rows = [{ id: 'kb-fixture', name: 'Test' }];
    else if (sql.includes('FROM cowork_kb_documents')) rows = [{ kb_id: 'kb-fixture', title: 'Test', body: 'Synthetic context' }];
    else if (sql.includes('FROM cowork_ai_providers') || sql.includes('INSERT INTO cowork_usage_events')) { /* no provider secrets or writes */ }
    else if (sql.includes('UPDATE cowork_conversations SET langgraph_thread_id')) {
      if (sql.includes('IS NULL') && currentThread !== null) return { rows: [], rowCount: 0, command: 'UPDATE' };
      currentThread = params[2] as string | null;
      if (sql.includes('RETURNING')) rows = [{ langgraph_thread_id: currentThread }];
    } else throw new Error('unexpected fixture SQL');
    return { rows, rowCount: rows.length, command: 'SELECT' };
  }) as typeof db.query;
  globalThis.fetch = (async (input: string, init?: RequestInit) => {
    const url = new URL(input);
    if (url.origin !== 'http://synthetic.invalid') throw new Error('unexpected fixture URL');
    if (url.pathname === '/threads/old-thread/state') {
      return stateStatus === 200 ? Response.json({ values: { messages: [human(history)] } }) : new Response('', { status: stateStatus });
    }
    if (url.pathname === '/assistants/search') {
      assistantSearches++;
      return Response.json([{ assistant_id: rotateAssistant && assistantSearches > 1 ? 'refreshed-assistant' : 'synthetic-assistant' }]);
    }
    if (url.pathname === '/threads') { threadCreates++; return Response.json({ thread_id: 'new-thread' }); }
    const path = /^\/threads\/(old-thread|new-thread)\/runs\/(wait|stream)$/.exec(url.pathname);
    if (!path) throw new Error('unexpected fixture path');
    const body = JSON.parse(String(init?.body)) as { assistant_id: string; input: { messages: typeof requests[number]['messages'] } };
    requests.push({ thread: path[1], assistant: body.assistant_id, messages: body.input.messages, provider: new Headers(init?.headers).get('x-cowork-ai-provider') });
    if (path[1] === 'old-thread') {
      if (oldStatus === 'network') throw new TypeError('synthetic network failure');
      const status = requests.length === 1 ? oldStatus : retryStatus;
      if (status !== 200) return new Response('', { status });
    }
    const reply = [{ type: 'ai', id: 'synthetic-reply', content: 'ok' }];
    return path[2] === 'wait' ? Response.json({ messages: reply }) : new Response('event: messages\ndata: ' + JSON.stringify(reply) + '\n\n');
  }) as typeof fetch;
  const run = async (mode: 'wait' | 'stream', input: ChatContent): Promise<string> => {
    currentThread = 'old-thread'; requests = []; assistantSearches = 0; threadCreates = 0; invalidateAssistant('chat_agent');
    const conversation = { id: cid, user_id: uid, agent_id: null, graph_id: 'chat_agent', langgraph_thread_id: currentThread, title: 'Fixture', created_at: new Date(), updated_at: new Date() };
    try {
      if (mode === 'wait') return await sendConversationMessage(conversation, input, 'local_ai');
      for await (const event of streamConversationMessage(conversation, input, undefined, 'local_ai')) if (event.type === 'done') return event.reply;
      return 'no-done';
    } catch (e) {
      if (!(e instanceof CoworkError)) throw e;
      if (e.code === 'AGENT_THREAD_UNAVAILABLE') {
        assert(e.status === 502, mode + ': internal unavailable status');
        const route = new Hono();
        route.get('/', c => fail(c, e));
        const response = await route.request('/');
        assert(response.status === 503, mode + ': controller maps unavailable to HTTP 503');
        assert((await response.json()).error.code === e.code, mode + ': unavailable envelope code');
        if (mode === 'stream') {
          async function* rejectedRun(): AsyncGenerator<CoworkStreamEvent> { throw e; }
          const sse = CoworkConversationsController.createCoworkSseBody(rejectedRun(), async () => {});
          const frame = await new Response(sse).text();
          assert(frame.includes('\"type\":\"error\"') && frame.includes('\"code\":\"AGENT_THREAD_UNAVAILABLE\"'),
            'stream: pre-delta missing thread produces public SSE error frame');
        }
      }
      return e.code;
    } finally { observedThread = conversation.langgraph_thread_id; }
  };
  const users = (i: number) => requests[i].messages.filter(m => m.role === 'user');
  try {
    for (const mode of ['wait', 'stream'] as const) {
      history = normalizedA; oldStatus = 200;
      assert(await run(mode, b) === 'ok' && requests.length === 1 && JSON.stringify(users(0)[0]?.content) === JSON.stringify(b), mode + ': distinct image is sent once');
      assert(await run(mode, a) === 'ok' && requests.length === 1 && users(0).length === 0, mode + ': identical image retry preserved');
      history = 'same';
      assert(await run(mode, 'same') === 'ok' && requests.length === 1 && users(0).length === 0, mode + ': ordinary text retry preserved');
      history = normalizedA; oldStatus = 404; stateStatus = 404;
      assert(await run(mode, a) === 'AGENT_THREAD_UNAVAILABLE' && requests.length === 1 &&
        currentThread === 'old-thread' && observedThread === 'old-thread' && threadCreates === 0,
        mode + ': missing thread is preserved, no new thread or replay');
      stateStatus = 500;
      assert(await run(mode, a) === 'AGENT_THREAD_UNAVAILABLE' && requests.length === 1 &&
        observedThread === 'old-thread' && threadCreates === 0, mode + ': uncertain history cannot trigger recreation');
      stateStatus = 200; rotateAssistant = false;
      assert(await run(mode, a) === 'AGENT_UPSTREAM_ERROR' && requests.length === 1 && threadCreates === 0,
        mode + ': same assistant ID cannot justify retry');
      rotateAssistant = true;
      assert(await run(mode, a) === 'ok' && requests.length === 2 &&
        requests.every(r => r.thread === 'old-thread' && r.provider === 'local_ai') &&
        requests[0].assistant !== requests[1].assistant && users(0).length === 0 && users(1).length === 0 &&
        requests[0].messages[0]?.content === requests[1].messages[0]?.content &&
        currentThread === 'old-thread' && observedThread === 'old-thread' && threadCreates === 0,
        mode + ': refreshed assistant retries same confirmed thread with unchanged deduplication');
      retryStatus = 404;
      assert(await run(mode, a) === 'AGENT_UPSTREAM_ERROR' && requests.length === 2 &&
        observedThread === 'old-thread' && threadCreates === 0, mode + ': second 404 never creates a thread');
      retryStatus = 200; rotateAssistant = false;
      for (const status of [500, 429]) {
        oldStatus = status;
        assert(await run(mode, a) === 'AGENT_UPSTREAM_ERROR' && requests.length === 1 && currentThread === 'old-thread', mode + ': non-404 never replays or switches provider');
      }
      oldStatus = 'network';
      assert(await run(mode, a) === 'AGENT_UNAVAILABLE' && requests.length === 1 && currentThread === 'old-thread', mode + ': ambiguous network failure never replays');
    }
  } finally {
    invalidateAssistant('chat_agent'); globalThis.fetch = originalFetch; db.query = originalQuery;
    keys.forEach((key, i) => { if (oldEnv[i] === undefined) delete process.env[key]; else process.env[key] = oldEnv[i]; });
  }
}

// 4. Content validation
assert(validateContent('  hello  ').firstText === 'hello', 'validateContent trims text');
const withImage = validateContent([
  { type: 'text', text: 'yeh dekho' },
  { type: 'image', mimeType: 'image/jpeg', data: '/9j/abc=' },
]);
assert(Array.isArray(withImage.content) && withImage.content.length === 2, 'validateContent accepts image blocks');

let rejected = false;
try {
  validateContent([{ type: 'image', mimeType: 'application/pdf', data: 'x' }]);
} catch {
  rejected = true;
}
assert(rejected, 'validateContent rejects non-image mime');

let rejectedEmpty = false;
try {
  validateContent('   ');
} catch {
  rejectedEmpty = true;
}
assert(rejectedEmpty, 'validateContent rejects empty text');

// 5. Cron matcher + due guard. Dates are written as IST wall-clock instants
// (new Date('...+05:30')) because matching follows the org timezone, not the
// machine running the test.
const ist = (iso: string) => new Date(iso);
assert(cronMatches('0 9 * * *', ist('2026-01-15T09:00:00+05:30')), 'cron daily 09:00 matches');
assert(!cronMatches('0 9 * * *', ist('2026-01-15T09:01:00+05:30')), 'cron daily 09:00 rejects 09:01');
assert(cronMatches('*/15 * * * *', ist('2026-01-15T10:15:00+05:30')), 'cron step matches :15');
assert(cronMatches('0 0 1 * 1', ist('2026-01-01T00:00:00+05:30')), 'cron dom/dow OR rule (dom hit)');
assert(!cronMatches('bad expr', new Date()), 'cron invalid expression rejected');
// The API runs in UTC on the VPS: 09:00 IST is 03:30 UTC and must still match.
assert(cronMatches('0 9 * * *', new Date('2026-01-15T03:30:00Z')), 'cron matches IST wall clock, not server UTC');
assert(!cronMatches('0 9 * * *', new Date('2026-01-15T09:00:00Z')), 'cron does not match the same clock reading in UTC');
assert(isScheduleDue('0 9 * * *', ist('2026-01-15T09:00:00+05:30'), null), 'due when never run');
assert(
  !isScheduleDue('0 9 * * *', ist('2026-01-15T09:00:30+05:30'), ist('2026-01-15T09:00:05+05:30')),
  'not due twice in same minute'
);
assert(
  isScheduleDue('0 9 * * *', ist('2026-01-16T09:00:00+05:30'), ist('2026-01-15T09:00:05+05:30')),
  'due again next day'
);

// 6. Cron validation + minimum interval (cost guard)
assert(cronExpressionValid('0 9 * * *'), 'valid cron accepted');
assert(!cronExpressionValid('* * * *'), 'short cron rejected');
assert(!cronMinIntervalOk('* * * * *'), 'every-minute cron rejected (<15min)');
assert(!cronMinIntervalOk('*/10 * * * *'), '10-minute step rejected');
assert(cronMinIntervalOk('*/15 * * * *'), '15-minute step accepted');
assert(cronMinIntervalOk('0 9 * * *'), 'daily cron accepted');

// Real scheduled-run entry point: claimed attempts, not successful completions,
// consume the per-tick bound. Every provider request and DB write is synthetic.
{
  const originalQuery = db.query, originalFetch = globalThis.fetch, RealDate = Date;
  const at = RealDate.parse('2026-01-15T03:30:05Z');
  class FixedDate extends RealDate {
    constructor(value?: string | number | Date) {
      super(value instanceof RealDate ? value.getTime() : value ?? at);
    }
    static now() { return at; }
  }
  const keys = ['COWORK_LANGGRAPH_URL', 'COWORK_LANGGRAPH_SECRET', 'LOCAL_AI_TOKEN'] as const;
  const oldEnv = keys.map(key => process.env[key]);
  globalThis.Date = FixedDate as DateConstructor;
  process.env.COWORK_LANGGRAPH_URL = 'http://synthetic.invalid';
  process.env.COWORK_LANGGRAPH_SECRET = 'synthetic-test-secret';
  process.env.LOCAL_AI_TOKEN = '';
  const makeRows = (prefix: string, count: number) => Array.from({ length: count }, (_, i) => ({
    id: prefix + i, user_id: prefix + '-user-' + i, name: 'Fixture', prompt: 'fixture-schedule-' + prefix + i,
    cron_expr: '*/15 * * * *', last_run_at: null as string | null,
  }));
  let due = makeRows('f', 12), claims: string[] = [], denied: string[] = [], creations: string[] = [], runs: string[] = [];
  let deny = new Set<string>(), succeed = new Set<string>(), failCreate = new Set<string>(), threadSequence = 0;
  db.query = (async (sql: string, params: unknown[] = []) => {
    let rows: unknown[] = [];
    if (sql.includes('FROM cowork_schedules WHERE enabled = TRUE') ||
        (sql.includes('FROM cowork_schedules') && sql.includes('WHERE enabled = TRUE'))) {
      rows = due.map(row => ({ ...row }));
    } else if (sql.includes('UPDATE cowork_schedules') && sql.includes("date_trunc('minute', last_run_at) < $3")) {
      const row = due.find(item => item.id === params[0] && item.user_id === params[1]);
      if (!row || deny.has(row.id) || row.last_run_at) { denied.push(String(params[0])); }
      else {
        if (params[2] !== '2026-01-15T03:30:00.000Z') throw new Error('fixture minute mismatch');
        row.last_run_at = new Date().toISOString(); claims.push(row.id); rows = [{ id: row.id }];
      }
    } else if (sql.includes('COUNT(*)') && sql.includes('cowork_conversations')) rows = [{ c: 0 }];
    else if (sql.includes('INSERT INTO cowork_conversations')) {
      const user = String(params[0]); creations.push(user);
      if (failCreate.has(user)) throw new Error('synthetic create failed');
      rows = [{ id: 'fixture-conv-' + creations.length, user_id: user, agent_id: null, graph_id: 'chat_agent', langgraph_thread_id: null, title: 'Fixture', created_at: new Date(), updated_at: new Date() }];
    } else if (sql.includes('FROM cowork_knowledge_bases') || sql.includes('FROM cowork_ai_providers') ||
        sql.includes('INSERT INTO cowork_usage_events') || (sql.includes('UPDATE cowork_conversations') && sql.includes('updated_at'))) { /* no external context or DB writes */ }
    else if (sql.includes('UPDATE cowork_conversations SET langgraph_thread_id') && sql.includes('RETURNING langgraph_thread_id')) rows = [{ langgraph_thread_id: params[2] }];
    else throw new Error('unexpected scheduler fixture SQL');
    return { rows, rowCount: rows.length, command: 'SELECT' };
  }) as typeof db.query;
  globalThis.fetch = (async (input: string, init?: RequestInit) => {
    const url = new URL(input);
    if (url.origin !== 'http://synthetic.invalid') throw new Error('unexpected fixture URL');
    if (url.pathname === '/assistants/search') return Response.json([{ assistant_id: 'fixture-assistant' }]);
    if (url.pathname === '/threads') return Response.json({ thread_id: 'fixture-thread-' + (++threadSequence) });
    if (/^\/threads\/fixture-thread-\d+\/runs\/wait$/.test(url.pathname)) {
      const message = JSON.parse(String(init?.body)).input.messages.find((m: {role: string}) => m.role === 'user');
      const id = String(message?.content).replace(/^fixture-schedule-/, '');
      if (!due.some(row => row.id === id)) throw new Error('unexpected scheduler fixture prompt');
      runs.push(id);
      return succeed.has(id) ? Response.json({ messages: [{ type: 'ai', content: 'ok' }] }) : new Response('', { status: 500 });
    }
    throw new Error('unexpected fixture endpoint');
  }) as typeof fetch;
  try {
    const first = await CoworkScheduler.tick(true);
    assert(first.ran === 0 && claims.length === 10 && creations.length === 10 && runs.length === 10,
      'scheduler all failures use exactly ten claimed attempt slots; ran remains success count');
    const second = await CoworkScheduler.tick(true);
    assert(second.ran === 0 && claims.length === 12 && runs.length === 12 && new Set(runs).size === 12,
      'same-minute later tick may process fresh due rows but never replays failed claimed runs');
    due = makeRows('m', 16); for (const row of due.slice(1, 6)) row.user_id = 'm-shared-user';
    claims = []; denied = []; creations = []; runs = [];
    deny = new Set(['m0']); failCreate = new Set(['m-shared-user']);
    succeed = new Set(['m6', 'm8']);
    const mixed = await CoworkScheduler.tick(true);
    assert(mixed.ran === 2 && claims.length === 10 && creations.length === 10 && runs.length === 7 &&
      claims.filter(id => ['m1', 'm2', 'm3'].includes(id)).length === 3 &&
      !claims.includes('m4') && !claims.includes('m5') && denied.includes('m0') && !claims.includes('m0'),
      'failed create counts toward global/per-user attempt cap, unclaimed row does not, successes reported accurately');
  } finally {
    invalidateScheduledAssistant('chat_agent'); db.query = originalQuery; globalThis.fetch = originalFetch; globalThis.Date = RealDate;
    keys.forEach((key, i) => { if (oldEnv[i] === undefined) delete process.env[key]; else process.env[key] = oldEnv[i]; });
  }
}

// 6b. Per-user skills context formatter (caps)
assert(formatUserSkillsContext([]) === '', 'empty skills -> empty context');
const ctxOut = formatUserSkillsContext([
  { name: 'a', description: 'd', instructions: 'x'.repeat(5000) },
]);
assert(
  ctxOut.includes('## कौशल: a') && ctxOut.length < 5000,
  'context truncates long instructions',
  `len=${ctxOut.length}`
);

// 6c. LangGraph secret getter follows env
delete process.env.COWORK_LANGGRAPH_SECRET;
assert(integrations.coworkLanggraphSecret() === '', 'langgraph secret empty when unset');
process.env.COWORK_LANGGRAPH_SECRET = 's3cr3t-value';
assert(integrations.coworkLanggraphSecret() === 's3cr3t-value', 'langgraph secret read from env');
delete process.env.COWORK_LANGGRAPH_SECRET;
assert(
  ZOHO_BOOKS_SCOPE ===
    'ZohoBooks.contacts.ALL,ZohoBooks.settings.ALL,ZohoBooks.estimates.ALL,ZohoBooks.invoices.ALL,ZohoBooks.customerpayments.ALL,ZohoBooks.creditnotes.ALL,ZohoBooks.projects.ALL,ZohoBooks.expenses.ALL,ZohoBooks.salesorders.ALL,ZohoBooks.purchaseorders.ALL,ZohoBooks.bills.ALL,ZohoBooks.debitnotes.ALL,ZohoBooks.vendorpayments.ALL,ZohoBooks.banking.ALL,ZohoBooks.accountants.ALL',
  'zoho scope grants ALL on every Books module family (writes approval-gated in-app)'
);
assert(Object.keys(ZOHO_BOOKS_MODULES).length === 11, 'zoho books exposes 11 modules');
assert(
  isZohoBooksModule('invoices') && isZohoBooksModule('bankaccounts') && isZohoBooksModule('items'),
  'zoho module guard accepts known modules'
);
assert(!isZohoBooksModule('nonsense') && !isZohoBooksModule(''), 'zoho module guard rejects unknown modules');
assert(isZohoBooksModule('taxes'), 'zoho taxes module registered for GST context');
{
  const okPayload = validateApprovalPayload('zoho_invoice_status', {
    invoiceId: '982000000567114',
    organizationId: '60093469161',
    status: 'sent',
  });
  assert(okPayload.invoiceId === '982000000567114' && okPayload.status === 'sent', 'approval payload validated');
  let badStatusRejected = false;
  try {
    validateApprovalPayload('zoho_invoice_status', { invoiceId: '123456', organizationId: '60093469161', status: 'paid' });
  } catch { badStatusRejected = true; }
  assert(badStatusRejected, 'approval payload rejects non-endpoint invoice status');
  let badActionRejected = false;
  try {
    validateApprovalPayload('zoho_invoice_delete', { invoiceId: '123456', organizationId: '60093469161', status: 'sent' });
  } catch { badActionRejected = true; }
  assert(badActionRejected, 'unsupported write action rejected');
  const future = new Date(Date.now() + 60000);
  const past = new Date(Date.now() - 60000);
  assert(approvalDecideOutcome({ status: 'pending', expires_at: future }, true) === 'allowed', 'pending+allow -> allowed');
  assert(approvalDecideOutcome({ status: 'pending', expires_at: future }, false) === 'denied', 'pending+deny -> denied');
  assert(approvalDecideOutcome({ status: 'pending', expires_at: past }, true) === 'expired', 'expired pending -> expired');
  assert(approvalDecideOutcome({ status: 'executed', expires_at: future }, true) === 'invalid', 'decided row cannot be re-decided');
  for (const failsBeforeSend of [false, true]) {
    let status: ApprovalRow['status'] = 'allowed';
    let resultMessage = '';
    let writes = 0;
    const row = {
      id: 'approval-test', user_id: 'user-test', provider: 'github',
      action: 'github_workflow_dispatch',
      payload: { owner: 'owner', repo: 'repo', workflowId: 'ci.yml', ref: 'main' },
      status: 'allowed', expires_at: new Date(Date.now() + 60_000),
      result_message: null, created_at: new Date(), decided_at: new Date(), executed_at: null,
    } satisfies ApprovalRow;
    const query = async <T>(sql: string, params: unknown[] = []): Promise<T[]> => {
      if (sql.includes("status = 'allowed'") && sql.includes('RETURNING')) {
        if (status !== 'allowed') return [];
        status = 'executed';
        return [{ ...row, status } as T];
      }
      if (sql.startsWith('SELECT')) return [{ ...row, status } as T];
      if (sql.includes("SET status = 'allowed'")) status = 'allowed';
      if (typeof params[2] === 'string') resultMessage = params[2];
      return [];
    };
    const deps = {
      query,
      getZohoAccessToken: async () => ({ token: 'unused', organizationId: null, connectionId: 'unused' }),
      updateZohoInvoiceStatus: async () => ({ message: '' }),
      getMoreAccessToken: async () => {
        if (failsBeforeSend) throw new Error('private-token-in-upstream-error');
        return 'test-token';
      },
      dispatchGithubWorkflow: async () => {
        writes++;
        throw new Error('private-token-in-upstream-error');
      },
    };
    await executeApproval(row.user_id, row.id, deps).catch(() => undefined);
    assert(status === (failsBeforeSend ? 'allowed' : 'executed'), 'approval failure preserves safe retry status');
    assert(writes === (failsBeforeSend ? 0 : 1), 'approval remote dispatch reached only after token resolution');
    assert(!resultMessage.includes('private-token'), 'approval failure redacts upstream error');
    if (!failsBeforeSend) {
      await executeApproval(row.user_id, row.id, deps).catch(() => undefined);
      assert(writes === 1, 'uncertain approval cannot dispatch twice');
    }
  }
}
assert(zohoScopesSatisfied(ZOHO_BOOKS_SCOPE) === true, 'full ALL grant satisfies zoho scopes');
assert(zohoScopesSatisfied('ZohoBooks.invoices.READ ZohoBooks.settings.READ') === false, 'old READ grant does not satisfy ALL scopes');
assert(zohoScopesSatisfied(null) === false, 'missing grant does not satisfy zoho scopes');
assert(parseGithubRepoTarget('owner/repo').repo === 'repo', 'github repo target parsed');
assert(parseGithubRepoTarget('https://github.com/owner/repo.git').owner === 'owner', 'github repo URL parsed');
{
  let badRepo = false;
  try { parseGithubRepoTarget('noslash'); } catch { badRepo = true; }
  assert(badRepo, 'github repo without slash rejected');
  let dotDot = false;
  try { parseGithubRepoTarget('../evil'); } catch { dotDot = true; }
  assert(dotDot, 'github repo traversal rejected');
}
assert(
  mapGithubWorkflows({ workflows: [{ id: 1, name: 'CI', path: '.github/workflows/ci.yml', state: 'active' }, { id: '', name: 'x' }] }).length === 1,
  'github workflows mapped and filtered'
);
assert(
  mapGithubRuns({ workflow_runs: [{ id: 9, name: 'CI', status: 'completed', conclusion: 'success', event: 'push', head_branch: 'main', created_at: '2026-01-01', html_url: 'u' }] })[0].conclusion === 'success',
  'github runs mapped'
);
{
  const ghPayload = validateGithubDispatchPayload({ owner: 'o', repo: 'r', workflowId: 'ci.yml', ref: 'main' });
  assert(ghPayload.ref === 'main' && ghPayload.workflowId === 'ci.yml', 'github dispatch payload validated');
  let badWorkflow = false;
  try { validateGithubDispatchPayload({ owner: 'o', repo: 'r', workflowId: 'evil.exe', ref: 'main' }); } catch { badWorkflow = true; }
  assert(badWorkflow, 'github dispatch rejects non-workflow file');
  let badRef = false;
  try { validateGithubDispatchPayload({ owner: 'o', repo: 'r', workflowId: '1', ref: '../etc' }); } catch { badRef = true; }
  assert(badRef, 'github dispatch rejects traversal ref');
  const viaDispatcher = validateApprovalPayload('github_workflow_dispatch', { owner: 'o', repo: 'r', workflowId: '2', ref: 'dev' });
  assert(viaDispatcher.owner === 'o', 'approval dispatcher routes github action');
}
for (const [modKey, modCfg] of Object.entries(ZOHO_BOOKS_MODULES)) {
  assert(
    modCfg.path.length > 0 && modCfg.listKeys.length > 0 && modCfg.detailKeys.length > 0 && modCfg.titleKeys.length > 0,
    `zoho module ${modKey} fully configured`
  );
}
assert(detectZohoOrgIdFromText('60093469161 ये है id') === '60093469161', 'plain-text zoho org id detected');
assert(detectZohoOrgIdFromText('12345') === undefined, 'short number is not a zoho org id');
assert(detectZohoOrgIdFromText('111111 222222') === undefined, 'ambiguous org ids are not auto-detected');
assert(looksLikeZohoBooksQuestion('मेरे invoices और expenses बताओ'), 'books question keywords detected (Hindi/English)');
assert(looksLikeZohoBooksQuestion('बकाया बिल कितना है?'), 'hindi books question detected');
assert(!looksLikeZohoBooksQuestion('weather kaisa hai'), 'non-books question not detected');
assert(!looksLikeZohoBooksQuestion('यह बिल्कुल सही है'), 'hindi substring बिल्कुल is not a books bill');
assert(!looksLikeZohoBooksQuestion('विशेष जानकारी चाहिए'), 'hindi substring विशेष is not a books balance');
assert(hasZohoOrgContext('60093469161 ये है id'), 'org context detected from id wording');
assert(!hasZohoOrgContext('9876543210'), 'bare phone-like number has no org context');
assert((await saveZohoOrgId('test-user', 'abc')) === false, 'invalid zoho org id is not saved');
await upsertZohoConnection('zoho-org-user', {
  accessToken: 'test-access-token',
  refreshToken: 'test-refresh-token',
  expiresAt: new Date(Date.now() + 3600_000),
  scopes: ZOHO_BOOKS_SCOPE,
});
assert(await saveZohoOrgId('zoho-org-user', '111111'), 'zoho org A saved');
assert((await getZohoConnection('zoho-org-user'))?.external_org_id === '111111', 'zoho org A persisted');
assert(await saveZohoOrgId('zoho-org-user', '222222'), 'zoho org B saved');
assert((await getZohoConnection('zoho-org-user'))?.external_org_id === '222222', 'zoho org B persisted');
assert(await saveZohoOrgId('zoho-org-user', '111111'), 'zoho org A re-saved after B');
assert((await getZohoConnection('zoho-org-user'))?.external_org_id === '111111', 'zoho org A persisted after switch back');
await upsertZohoConnection('zoho-org-user', { accessToken: 'new-access', refreshToken: 'new-refresh', expiresAt: new Date(Date.now() + 3600_000) });
assert((await getZohoConnection('zoho-org-user'))?.external_org_id === '111111', 're-consent preserves selected organization');
assert(pickSingleZohoOrgId({ organizations: [{ organization_id: '60093469161' }] }) === '60093469161', 'single zoho org auto-detected');
assert(pickSingleZohoOrgId({ organizations: [{ organization_id: '111111' }, { organization_id: '222222' }] }) === null, 'multiple zoho orgs are not auto-picked');
assert(pickSingleZohoOrgId({ organizations: [] }) === null, 'zero zoho orgs -> null');
assert(pickSingleZohoOrgId({ organizations: [{ organization_id: 'abc' }] }) === null, 'malformed zoho org id ignored');
assert(pickSingleZohoOrgId(null) === null, 'missing zoho organizations payload -> null');
assert(pickSingleZohoOrgId({ organizations: [{ organization_id: '111111' }, { organization_id: '111111' }] }) === '111111', 'duplicate single zoho org still resolves');
assert(parseZohoOrganizations({ organizations: [{ organization_id: '111111', organization_name: 'आश्रम' }, { organization_id: '222222', name: 'Shop' }, { organization_id: '111111' }, { organization_id: 'bad' }] }).length === 2, 'zoho orgs parsed, deduped, malformed dropped');
assert(parseZohoOrganizations({ organizations: [{ organization_id: '111111', organization_name: 'आश्रम' }] })[0].name === 'आश्रम', 'zoho org name kept');
assert(parseZohoOrganizations({ organizations: [{ id: '333333' }] })[0].name === '333333', 'zoho org name falls back to id');
assert(parseZohoOrganizations(null).length === 0, 'zoho orgs null payload -> empty');

// 7. Zoho configured flag follows env
delete process.env.ZOHO_BOOKS_CLIENT_ID;
delete process.env.ZOHO_BOOKS_CLIENT_SECRET;
assert(!zohoBooksConfigured(), 'zoho not configured without env');
process.env.ZOHO_BOOKS_CLIENT_ID = 'cid';
process.env.ZOHO_BOOKS_CLIENT_SECRET = 'csecret';
assert(zohoBooksConfigured(), 'zoho configured with both env vars');
const zohoAuth = new URL(buildZohoAuthorizeUrl('state123'));
assert(zohoAuth.searchParams.get('prompt') === 'consent' && zohoAuth.searchParams.get('access_type') === 'offline', 'zoho requests consent and offline grant');
{
  const watchdog = setTimeout(() => { console.error('FAIL: Zoho session tests did not settle'); process.exit(1); }, 10000);
  const originalFetch = globalThis.fetch, originalQuery = db.query, originalTransaction = db.transaction;
  const userId = 'synthetic-zoho-session';
  const fixture = (access = 'old-token', refresh: string | null = 'durable-grant', expiry = -1000): ConnectionRow => ({
    id: crypto.randomUUID(), user_id: userId, provider: 'zoho_books', status: 'connected',
    access_token_encrypted: CryptoEngine.encryptAes256Gcm(access),
    refresh_token_encrypted: refresh ? CryptoEngine.encryptAes256Gcm(refresh) : null,
    token_expires_at: new Date(Date.now() + expiry), scopes: ZOHO_BOOKS_SCOPE, external_org_id: '123456',
    created_at: new Date(), updated_at: new Date(),
  });
  let stored: ConnectionRow | null = fixture(), grants = 0, booksCalls = 0;
  let tokenResponse: Record<string, unknown> = { access_token: 'new-token', expires_in: 3600 };
  let onRefresh: (() => Promise<void>) | undefined, onOldRead: (() => Promise<void>) | undefined;
  let oldReads = 0, rejectAll = false;
  let beforeRefreshLock: (() => void) | undefined;
  const codeFor = async (call: () => Promise<unknown>) => {
    try { await call(); return ''; } catch (e) { if (e instanceof CoworkError) return e.code; throw e; }
  };
  db.query = (async (sql: string, params: unknown[] = []) => {
    if (sql.includes('cowork_zoho_refresh_leases') && !sql.startsWith('INSERT')) return {rows:[{}],rowCount:1,command:'SELECT'};
    if (sql.startsWith('INSERT INTO cowork_zoho_refresh_leases')) { beforeRefreshLock?.(); return { rows: [{acquired:true}], rowCount:1, command:'SELECT' }; }
    if (!sql.includes('cowork_connections') || params[0] !== userId) throw new Error('unexpected synthetic query');
    if (sql.startsWith('SELECT')) return { rows: stored ? [{...stored}] : [], rowCount: stored ? 1 : 0, command: 'SELECT' };
    if (sql.startsWith('INSERT') && stored && sql.includes('id = EXCLUDED.id') && sql.includes('scopes = COALESCE(EXCLUDED.scopes, cowork_connections.scopes)')) {
      stored = { ...stored, id: crypto.randomUUID(), access_token_encrypted: params[2] as string, refresh_token_encrypted: params[3] as string, token_expires_at: params[4] as string, scopes: (params[5] as string | null) ?? stored.scopes };
      return { rows: [], rowCount: 1, command: 'INSERT' }; }
    if (sql.startsWith('DELETE')) { stored = null; return { rows: [], rowCount: 1, command: 'DELETE' }; }
    if (sql.startsWith('UPDATE') && sql.includes('access_token_encrypted = $8 AND refresh_token_encrypted = $9 RETURNING *')) {
      if (!stored || stored.id !== params[2] || stored.access_token_encrypted !== params[7] || stored.refresh_token_encrypted !== params[8]) return { rows: [], rowCount: 0, command: 'UPDATE' };
      stored = { ...stored, access_token_encrypted: params[3] as string,
        refresh_token_encrypted: params[4] as string, token_expires_at: params[5] as string,
        scopes: (params[6] as string | null) ?? stored.scopes };
      return { rows: [{...stored}], rowCount: 1, command: 'UPDATE' };
    }
    throw new Error('unexpected synthetic operation');
  }) as typeof db.query;
  db.transaction = async work => work(db.query);
  globalThis.fetch = (async (input: string, init?: RequestInit) => {
    if (input === 'https://accounts.zoho.in/oauth/v2/token') {
      if ((init?.body as URLSearchParams).get('grant_type') === 'refresh_token') {
        if (!stored?.refresh_token_encrypted || (init?.body as URLSearchParams).get('refresh_token') !== CryptoEngine.decryptAes256Gcm(stored.refresh_token_encrypted)) throw new Error('refresh did not use persisted synthetic grant');
        grants++;
        await onRefresh?.();
      }
      return new Response(JSON.stringify(tokenResponse));
    }
    if (input === 'https://www.zohoapis.in/books/v3/organizations') {
      booksCalls++;
      if (rejectAll) return new Response('{}', { status: 401 });
      if (new Headers(init?.headers).get('Authorization') === 'Zoho-oauthtoken old-token') {
        oldReads++;
        if (oldReads === 2) await onOldRead?.();
        return new Response('{}', { status: 401 });
      }
      return new Response(JSON.stringify({ organizations: [{ organization_id: '123456' }] }));
    }
    throw new Error('unexpected synthetic Zoho endpoint');
  }) as typeof fetch;
  try {
    assert(await codeFor(() => exchangeZohoCode('synthetic-code')) === 'ZOHO_RECONNECT_REQUIRED', 'access-only OAuth grant cannot appear durably connected');
    tokenResponse = { access_token: 'grant-token', refresh_token: 'new-refresh', expires_in: 3600, api_domain: 'https://www.zohoapis.in' };
    const bundle = await exchangeZohoCode('synthetic-code');
    for (const api_domain of ['www.zohoapis.in/', 'https://www.zohoapis.in/books/v3/', 'https://api.zoho.in']) {
      tokenResponse.api_domain = api_domain; assert((await exchangeZohoCode('synthetic-code')).accessToken === 'grant-token', 'India API domain normalized without following it');
    }
    assert(bundle.refreshToken === 'new-refresh' && bundle.scopes === ZOHO_BOOKS_SCOPE, 'offline consent receives durable grant and requested scope when omitted');
    tokenResponse = { access_token: 'foreign-token', refresh_token: 'foreign-grant', api_domain: 'https://www.zohoapis.com' };
    for (const api_domain of ['https://www.zohoapis.com', 'https://www.zohoapis.in.evil.example', 'https://evil.example@www.zohoapis.in', 'https://www.zohoapis.in/unexpected']) {
      tokenResponse.api_domain = api_domain; assert(await codeFor(() => exchangeZohoCode('synthetic-code')) === 'ZOHO_REGION_MISMATCH', 'nonallowlisted provider URL rejected');
    }
    stored = fixture('legacy', null);
    assert(publicConnectionView(stored)?.reauthorization_required === true && await codeFor(() => getZohoAccessToken(userId)) === 'ZOHO_RECONNECT_REQUIRED', 'expired access-only connection requires actual re-consent');

    stored = fixture();
    tokenResponse = { access_token: 'new-token', refresh_token: 'rotated-grant', expires_in: 120 };
    const route = new Hono<{ Variables: { user: { userId: string } } }>();
    route.use('*', async (c, next) => { c.set('user', { userId }); await next(); });
    route.get('/organizations', CoworkConnectorsController.listZohoOrganizations);
    const [a, b] = await Promise.all([route.request('/organizations'), route.request('/organizations')]);
    assert(a.status === 200 && b.status === 200 && grants === 1, 'real organizations controller shares one expired-token refresh');
    assert(CryptoEngine.decryptAes256Gcm(stored!.refresh_token_encrypted!) === 'rotated-grant' && new Date(stored!.token_expires_at!).getTime() <= Date.now() + 120_000, 'refresh rotation encrypted, actual short expiry respected');

    stored = fixture(); grants = 0;
    const sameGrant = stored.id;
    beforeRefreshLock = () => {
      stored = {...fixture('replica-fresh', 'replica-rotated', 120_000), id: sameGrant};
      beforeRefreshLock = undefined;
    };
    assert((await getZohoAccessToken(userId)).token === 'replica-fresh' && grants === 0,
      'locked re-read reuses another replica’s committed generation without refreshing');
    stored = fixture('old-token', 'durable-grant', 3600_000); oldReads = 0; grants = 0;
    tokenResponse = { access_token: 'new-token', refresh_token: 'rotated-grant', expires_in: 3600 };
    let releaseOld!: () => void;
    const oldGate = new Promise<void>((resolve) => { releaseOld = resolve; });
    onOldRead = () => oldGate;
    const first = zohoBooksGetJson(userId, 'organizations'), second = zohoBooksGetJson(userId, 'organizations');
    await first; releaseOld(); await second;
    assert(grants === 1 && oldReads === 2 && CryptoEngine.decryptAes256Gcm(stored!.refresh_token_encrypted!) === 'rotated-grant', 'late 401 reuses persisted fresh access after refresh rotation');

    stored = fixture(); tokenResponse = { error: 'invalid_code', error_description: 'synthetic private error' };
    const revoked = await route.request('/organizations');
    const rejected = await revoked.text();
    assert(revoked.status === 409 && rejected.includes('ZOHO_RECONNECT_REQUIRED') && !rejected.includes('private error'), 'revoked provider grant asks re-consent, not NASVEN logout');
    tokenResponse = { error: 'invalid_client' };
    assert(await codeFor(() => getZohoAccessToken(userId)) === 'ZOHO_CLIENT_CONFIG', 'wrong client or datacenter gets admin configuration guidance');

    tokenResponse = { error: 'temporarily_unavailable' };
    assert(await codeFor(() => getZohoAccessToken(userId)) === 'CONNECTOR_UPSTREAM_ERROR', 'temporary token failure does not demand re-consent');
    async function changeDuringRefresh(change: () => Promise<void>) {
      let releaseRefresh!: () => void, startRefresh!: () => void;
      const refreshGate = new Promise<void>((resolve) => { releaseRefresh = resolve; });
      const refreshing = new Promise<void>((resolve) => { startRefresh = resolve; });
      onRefresh = async () => { startRefresh(); await refreshGate; };
      stored = fixture(); tokenResponse = { access_token: 'late-token', expires_in: 3600 };
      const pending = codeFor(() => getZohoAccessToken(userId));
      await refreshing; await change(); releaseRefresh();
      return pending;
    }
    assert(await changeDuringRefresh(() => deleteZohoConnection(userId)) === 'ZOHO_CONNECTION_CHANGED' && stored === null, 'in-flight refresh cannot resurrect prior disconnected connection');
    const replaced = fixture('replacement-access', 'replacement-grant', 3600_000);
    assert(await changeDuringRefresh(async () => { stored = replaced; }) === 'ZOHO_CONNECTION_CHANGED' && stored === replaced, 'in-flight refresh cannot overwrite a newer consent grant');
    const priorAccess = await getZohoAccessToken(userId);
    await upsertZohoConnection(userId, { accessToken: 'different-account-token', refreshToken: 'different-account-grant', expiresAt: new Date(Date.now() + 3600_000) });
    assert(await codeFor(() => getZohoAccessToken(userId, priorAccess)) === 'ZOHO_CONNECTION_CHANGED', 'auth retry cannot cross into a newer consent grant');
    assert(stored?.scopes === ZOHO_BOOKS_SCOPE && stored?.external_org_id === '123456', 're-consent preserves omitted scopes and organization');
    await deleteZohoConnection(userId);
    assert(await codeFor(() => getZohoAccessToken(userId, priorAccess)) === 'NOT_CONNECTED', 'late auth retry cannot resurrect disconnected grant');
    assert(booksCalls === 6, 'synthetic Books requests only for deliberate reads and one 401 retry each');
    rejectAll = true; onRefresh = undefined;
    tokenResponse = { access_token: 'new-token', expires_in: 3600 };
    for (const call of [() => zohoBooksGetJson(userId, 'organizations'), () => zohoBooksWriteJson(userId, 'POST', 'organizations'), () => zohoBooksGetBinary(userId, 'organizations')]) {
      stored = fixture('old-token', 'durable-grant', 3600_000); grants = booksCalls = 0;
      assert(await codeFor(call) === 'ZOHO_RECONNECT_REQUIRED' && grants === 1 && booksCalls === 2 && CryptoEngine.decryptAes256Gcm(stored!.refresh_token_encrypted!) === 'durable-grant', 'rejected refreshed token stops at second 401, omitted refresh preserved');
    }
  } finally { clearTimeout(watchdog); globalThis.fetch = originalFetch; db.query = originalQuery; db.transaction = originalTransaction; }
}
delete process.env.ZOHO_BOOKS_CLIENT_ID;
delete process.env.ZOHO_BOOKS_CLIENT_SECRET;

// 8. Router composition: connectors are auth-gated, OAuth callback is public
const connList = await app.request('/api/v1/cowork/connectors');
assert(connList.status === 401, 'connectors list requires login', `got ${connList.status}`);
const connInv = await app.request('/api/v1/cowork/connectors/zoho-books/invoices?organization_id=1');
assert(connInv.status === 401, 'zoho invoices requires login', `got ${connInv.status}`);
const connOrg = await app.request('/api/v1/cowork/connectors/zoho-books/org', {
  method: 'PATCH',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ organizationId: '60093469161' }),
});
assert(connOrg.status === 401, 'zoho org save requires login', `got ${connOrg.status}`);
const cbRes = await app.request('/api/v1/cowork/connectors/zoho-books/callback');
assert(cbRes.status === 400, 'zoho callback reachable without JWT (bad state -> 400)', `got ${cbRes.status}`);

// 9. Base64 whitespace normalization (python strict decoder compatibility)
const wsImg = validateContent([
  { type: 'text', text: 'देखो' },
  { type: 'image', mimeType: 'image/jpeg', data: '/9j/ abc=' },
]);
assert(
  Array.isArray(wsImg.content) &&
    (wsImg.content[1] as { data?: string }).data === '/9j/abc=',
  'validateContent strips base64 whitespace'
);

// 10. Usage extraction + usage routes auth
{
  const runRef = '00000000-0000-4000-8000-000000000001';
  const marker = { nasven_usage_scope: CHAT_REPLY_USAGE_SCOPE, nasven_usage_run: runRef };
  const report = { input_tokens: 41, output_tokens: 17, total_tokens: 58 };
  const earlier = { type: 'ai', id: 'older', content: 'old', response_metadata: { ...marker, nasven_usage_run: '00000000-0000-4000-8000-000000000002' }, usage_metadata: { input_tokens: 400, output_tokens: 90, total_tokens: 490 } };
  const raw = { type: 'ai', id: 'raw-callback', content: 'ok', usage_metadata: report };
  const final = { type: 'ai', id: 'final-reply', content: 'ok', response_metadata: marker, usage_metadata: report };
  const unknown = { ...final, usage_metadata: undefined };
  const parse = (messages: unknown[]) => extractUsageFromMessages(messages, runRef);
  const parsed = parse([earlier, raw, final, final]);
  assert(parsed.tokensIn === 41 && parsed.tokensOut === 17, 'only final attributed chat message counts, not repeated callbacks or history');
  assert(parse([final, raw, earlier, { type: 'human', content: 'concurrent' }]).tokensIn === 41,
    'exact dispatch marker survives unrelated later callbacks, replies and pending user');
  assert(parse([final, unknown, raw]).tokensIn === null && parse([earlier, raw, unknown]).tokensIn === null &&
    parse([earlier, { type: 'human', content: 'new' }]).tokensOut === null &&
    parse([earlier, raw]).tokensIn === null,
    'unknown latest reply or new pending human cannot inherit previous reported usage');
  assert(parse([]).tokensIn === null &&
    parse([{ ...final, usage_metadata: { ...report, input_tokens: -1 } }]).tokensIn === null &&
    parse([{ ...final, usage_metadata: { ...report, output_tokens: 2.5 } }]).tokensOut === null,
    'missing, negative and fractional counts are unknown');
  assert(parse([{ ...final, usage_metadata: { input_tokens: 0, output_tokens: 0, total_tokens: 0 } }]).tokensOut === 0,
    'explicit zero is reported, not unknown');

  assert(parse([earlier]).tokensIn === null &&
    extractUsageFromMessages([final]).tokensOut === null, 'a marked reply from another or unknown run cannot be attributed');

  const savedFetch = globalThis.fetch, savedQuery = db.query;
  const keys = ['COWORK_LANGGRAPH_URL', 'COWORK_LANGGRAPH_SECRET', 'LOCAL_AI_TOKEN'] as const;
  const oldEnv = keys.map(key => process.env[key]);
  process.env.COWORK_LANGGRAPH_URL = 'http://synthetic.invalid';
  process.env.COWORK_LANGGRAPH_SECRET = 'synthetic-test-secret';
  process.env.LOCAL_AI_TOKEN = '';
  const uid = 'synthetic-usage-user', cid = 'synthetic-usage-conv';
  let last = final as typeof final | typeof unknown, runCalls = 0, useCurrentRun = true, reviseUnknown = false;
  let writes: Array<{ event: unknown; input: unknown; output: unknown; scope: unknown }> = [];
  const aggregateQueries: string[] = [];
  db.query = (async (sql: string, params: unknown[] = []) => {
    let rows: unknown[] = [];
    if (sql.includes('INSERT INTO cowork_usage_events')) {
      if (params[0] !== uid) throw new Error('unexpected fixture user');
      writes.push({ event: params[3], input: params[5], output: params[6], scope: JSON.parse(String(params[8])).usageScope });
    } else if (sql.includes('FROM cowork_usage_events')) {
      if (params[1] !== uid) throw new Error('unexpected scoped usage query');
      aggregateQueries.push(sql);
      rows = sql.includes('unknown_usage_runs') ? [{ tokens_in: 41, tokens_out: 17, unknown_usage_runs: 2 }] : [];
    } else if (!params.includes(uid) || !['cowork_knowledge_bases', 'cowork_ai_providers', 'cowork_skills'].some(table => sql.includes(table))) throw new Error('unexpected fixture SQL');
    return { rows, rowCount: rows.length, command: 'SELECT' };
  }) as typeof db.query;
  globalThis.fetch = (async (input: string, init?: RequestInit) => {
    const url = new URL(input);
    if (url.origin !== 'http://synthetic.invalid') throw new Error('unexpected fixture URL');
    if (url.pathname === '/assistants/search') return Response.json([{ assistant_id: 'fixture-assistant' }]);
    if (url.pathname === '/threads/usage-thread/state') return Response.json({ values: { messages: [earlier] } });
    const sentRef = JSON.parse(String(init?.body)).config?.configurable?.nasven_usage_run;
    const reply = { ...last, response_metadata: { ...marker, nasven_usage_run: useCurrentRun ? sentRef : runRef } };
    if (url.pathname === '/threads/usage-thread/runs/wait') {
      runCalls++;
      return Response.json({ messages: [earlier, raw, reply, ...(reviseUnknown ? [{ ...reply, usage_metadata: undefined }] : []), { type: 'human', content: 'concurrent' }] });
    }
    if (url.pathname === '/threads/usage-thread/runs/stream') {
      runCalls++;
      return new Response([raw, reply, reply, ...(reviseUnknown ? [{ ...reply, content: '', usage_metadata: undefined }] : []), raw, { ...earlier, content: 'ok' }].map(m => 'event: messages\ndata: ' + JSON.stringify([m]) + '\n\n').join(''));
    }
    throw new Error('unexpected fixture endpoint');
  }) as typeof fetch;
  const run = async (mode: 'wait' | 'stream', graphId: string) => {
    writes = []; runCalls = 0;
    const conversation = { id: cid, user_id: uid, agent_id: null, graph_id: graphId, langgraph_thread_id: 'usage-thread', title: 'Fixture', created_at: new Date(), updated_at: new Date() };
    const message: ChatContent = 'fixture';
    if (mode === 'wait') return sendConversationMessage(conversation, message, 'local_ai');
    for await (const ev of streamConversationMessage(conversation, message, undefined, 'local_ai')) if (ev.type === 'done') return ev.reply;
    return '';
  };
  try {
    for (const mode of ['wait', 'stream'] as const) {
      last = final;
      assert(await run(mode, 'chat_agent') === 'ok' && runCalls === 1 && writes.length === 1 &&
        writes[0].input === 41 && writes[0].output === 17 && writes[0].scope === CHAT_REPLY_USAGE_SCOPE,
        mode + ': actual path writes only final attributed model count once');
      last = unknown;
      assert(await run(mode, 'chat_agent') === 'ok' && runCalls === 1 && writes.length === 1 &&
        writes[0].input === null && writes[0].output === null && writes[0].scope === 'unreported',
        mode + ': absent final provider report persists null, not earlier/raw or zero');
      last = final; reviseUnknown = true;
      assert(await run(mode, 'chat_agent') === 'ok' && writes.length === 1 && writes[0].input === null,
        mode + ': later matching marker without counts becomes unknown, unrelated callbacks cannot restore old counts');
      reviseUnknown = false; useCurrentRun = false;
      assert(await run(mode, 'chat_agent') === 'ok' && writes.length === 1 && writes[0].input === null, mode + ': prior-run final marker is not counted again');
      useCurrentRun = true;
      assert(await run(mode, 'skill_agent') === 'ok' && writes.length === 1 && writes[0].input === null,
        mode + ': multi-call graph does not claim single-reply measurement');
    }
    const totals = await getMyUsage(uid, 7);
    assert(totals.totals.tokensIn === 41 && totals.totals.tokensOut === 17 && totals.totals.unknownUsageRuns === 2 &&
      aggregateQueries.length === 2 && aggregateQueries.every(sql => sql.includes("metadata->>'usageScope' = 'chat_reply_model'")),
      'reported aggregates explicitly exclude legacy/unattributed rows and expose unknown count');
  } finally {
    invalidateAssistant('chat_agent'); invalidateAssistant('skill_agent');
    globalThis.fetch = savedFetch; db.query = savedQuery;
    keys.forEach((key, i) => { if (oldEnv[i] === undefined) delete process.env[key]; else process.env[key] = oldEnv[i]; });
  }
}
const usageMeRes = await app.request('/api/v1/cowork/usage/me');
assert(usageMeRes.status === 401, 'usage/me requires login', `got ${usageMeRes.status}`);
const usageAdminRes = await app.request('/api/v1/cowork/usage/admin/overview');
assert(usageAdminRes.status === 401, 'usage admin overview requires login', `got ${usageAdminRes.status}`);

// 11. AI providers metadata, masking, transient headers + auth-gated routes
assert(AI_PROVIDERS.length === 7, 'seven AI providers supported (incl. local_ai)', `got ${AI_PROVIDERS.length}`);
assert(isAiProvider('groq') && isAiProvider('local_ai') && !isAiProvider('evil'), 'provider allowlist enforced');
assert(
  AI_PROVIDER_DEFAULTS.oracle === '' &&
    Object.entries(AI_PROVIDER_DEFAULTS).every(([k, v]) => k === 'oracle' || v.length > 0),
  'provider defaults present except oracle model'
);
assert(maskApiKey('sk-1234567890') === '••••7890', 'maskApiKey shows last 4 only');
assert(maskApiKey('short') === '••••', 'maskApiKey hides short keys');
assert(!maskApiKey('sk-1234567890').includes('123456'), 'maskApiKey never exposes middle');
assert(
  AI_PROVIDER_LOCATION_RE.test('us-chicago-1') &&
    AI_PROVIDER_LOCATION_RE.test('global') &&
    !AI_PROVIDER_LOCATION_RE.test('BAD!') &&
    !AI_PROVIDER_LOCATION_RE.test('a b'),
  'location/region regex accepts safe slugs only'
);
function providerErrorCode(call: () => unknown): string | undefined {
  try { call(); return undefined; } catch (error) {
    return (error as { code?: string }).code;
  }
}
assert(providerErrorCode(() => providerHeaders(null)) === 'AI_PROVIDER_CONFIG_UNAVAILABLE',
  'missing configuration cannot silently send empty provider headers');
assert(providerErrorCode(() => providerHeaders({ provider: 'groq', apiKey: '', model: 'm' })) === 'AI_PROVIDER_KEY_REQUIRED',
  'missing cloud key cannot be silently replaced with another provider');
const ph = providerHeaders({
  provider: 'vertex',
  apiKey: 'k-123',
  model: 'gemini-3.5-flash-lite',
  project: 'proj-1',
  location: 'us-central1',
  region: 'us-chicago-1',
});
assert(
  ph['x-cowork-ai-provider'] === 'vertex' &&
    ph['x-cowork-ai-key'] === 'k-123' &&
    ph['x-cowork-ai-model'] === 'gemini-3.5-flash-lite' &&
    ph['x-cowork-ai-project'] === 'proj-1' &&
    ph['x-cowork-ai-location'] === 'us-central1' &&
    ph['x-cowork-ai-region'] === 'us-chicago-1',
  'provider headers carry transient credentials + fields'
);
const phMin = providerHeaders({ provider: 'gemini', apiKey: 'k', model: '' });
assert(
  Object.keys(phMin).length === 3 &&
    phMin['x-cowork-ai-model'] === AI_PROVIDER_DEFAULTS.gemini &&
    !('x-cowork-ai-project' in phMin),
  'provider headers resolve the model default and omit empty optional fields'
);
const aiListRes = await app.request('/api/v1/cowork/ai-providers');
assert(aiListRes.status === 401, 'ai providers list requires login', `got ${aiListRes.status}`);
const aiSaveRes = await app.request('/api/v1/cowork/ai-providers', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ provider: 'groq', apiKey: 'k' }),
});
assert(aiSaveRes.status === 401, 'ai providers save requires login', `got ${aiSaveRes.status}`);
const aiTestRes = await app.request('/api/v1/cowork/ai-providers/test', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ provider: 'groq', apiKey: 'k' }),
});
assert(aiTestRes.status === 401, 'ai providers test requires login', `got ${aiTestRes.status}`);
const aiDelRes = await app.request('/api/v1/cowork/ai-providers/groq', { method: 'DELETE' });
assert(aiDelRes.status === 401, 'ai providers delete requires login', `got ${aiDelRes.status}`);

// More connectors: routes require login
for (const [label, path, method] of [
  ['more connectors list', '/api/v1/cowork/connectors', 'GET'],
  ['more connector start', '/api/v1/cowork/connectors/gmail/start?format=json', 'GET'],
  ['more connector docs', '/api/v1/cowork/connectors/gmail/documents', 'GET'],
  ['more connector disconnect', '/api/v1/cowork/connectors/gmail', 'DELETE'],
  ['zoho mail start', '/api/v1/cowork/connectors/zoho_mail/start?format=json', 'GET'],
  ['zoho projects documents', '/api/v1/cowork/connectors/zoho_projects/documents', 'GET'],
  ['mcp oauth start', '/api/v1/cowork/connectors/mcp/00000000-0000-0000-0000-000000000000/oauth/start?format=json', 'POST'],
  ['mcp oauth disconnect', '/api/v1/cowork/connectors/mcp/00000000-0000-0000-0000-000000000000/oauth/disconnect', 'POST'],
] as const) {
  const res = await app.request(path, { method });
  assert(res.status === 401, `${label} requires login`, `got ${res.status}`);
}

// 7b. OAuth state cookie: start may come via cowork host (proxy) while callback lands on api host
const fakeCtx = (url: string) => ({ req: { url } }) as never;
// L12: explicit null is treated as absent, not as an invalid field —
// API clients legitimately send {aiProvider: null} for "no override";
// previously that 400'd the whole send.
assert(optionalString({}, 'aiProvider', 40) === undefined, 'absent optional field stays undefined (L12)');
assert(optionalString({ aiProvider: null }, 'aiProvider', 40) === undefined, 'explicit null optional field is absent, not invalid (L12)');
assert(aiProviderOverride({ aiProvider: null }) === undefined && aiProviderOverride({}) === undefined,
  'controller send parser maps null and absent to no override without network/DB');
assert(aiProviderOverride({ aiProvider: 'groq' }) === 'groq', 'controller preserves explicit supported provider');
for (const invalid of [42, {}, [], true]) {
  let rejected = false;
  try { aiProviderOverride({ aiProvider: invalid }); } catch { rejected = true; }
  assert(rejected, 'controller rejects non-string provider overrides');
}

assert(optionalString({ aiProvider: ' groq ' }, 'aiProvider', 40) === 'groq', 'present optional field is trimmed (L12)');
assert(
  (() => { try { optionalString({ aiProvider: 42 }, 'aiProvider', 40); return false; } catch { return true; } })(),
  'wrong-typed optional field still rejected (L12)'
);
assert(
  optionalString({ aiProvider: '' }, 'aiProvider', 40) === '',
  'explicit empty optional field stays empty-string (clear semantics preserved)'
);

assert(oauthStateCookie(fakeCtx('https://api.nasven.com/api/v1/cowork/connectors/github/start'), 'st', 'hash', true).includes('Domain=.nasven.com'), 'state cookie parent domain on api host');
assert(oauthStateCookie(fakeCtx('https://cowork.nasven.com/api/v1/cowork/connectors/github/start'), 'st', 'hash', true).includes('Domain=.nasven.com'), 'state cookie parent domain on cowork host');
assert(!oauthStateCookie(fakeCtx('http://localhost:3000/api/v1/cowork/connectors/github/start'), 'st', 'hash', false).includes('Domain='), 'state cookie host-only on localhost');
assert(oauthStateCookie(fakeCtx('https://api.nasven.com/x'), 'st', 'hash', true).includes('; Secure'), 'state cookie Secure when production');
const oauthCbRes = await app.request('https://api.nasven.com/api/v1/cowork/connectors/github/callback?code=testcode&state=teststate');
const oauthCbBody = await oauthCbRes.text();
assert(oauthCbRes.status === 400 && oauthCbBody.includes('State verification failed'), 'oauth callback without state cookie fails closed');

// 7c. Provider selection (per-message model override) + KB context formatting
function provRow(provider: string, isDefault: boolean, enabled = true): AiProviderRow {
  return {
    id: provider + '-id',
    user_id: 'u1',
    provider,
    api_key_encrypted: 'enc',
    model: provider + '-model',
    project: null,
    location: null,
    region: null,
    enabled,
    is_default: isDefault,
    created_at: '2026-01-01T00:00:00Z',
    updated_at: '2026-01-01T00:00:00Z',
  };
}
const provRows = [provRow('groq', false), provRow('gemini', true), provRow('sarvam', false, false)];
assert(selectProviderRow(provRows, 'groq')?.provider === 'groq', 'provider override picks matching enabled row');
assert(selectProviderRow(provRows, 'sarvam') === null, 'disabled override does not silently switch providers');
assert(selectProviderRow(provRows, 'bogus') === null, 'invalid override does not silently switch providers');
assert(selectProviderRow(provRows)?.provider === 'gemini', 'no override uses default row');
assert(selectProviderRow([], 'groq') === null, 'no rows yields null provider');
const mockRead = () => 'synthetic-key';
assert(resolveProviderChoice(provRows, aiProviderOverride({ aiProvider: null }), '', mockRead).provider === 'gemini',
  'controller null override resolves configured default in pure provider selection');
assert(resolveProviderChoice(provRows, 'groq', '', mockRead).provider === 'groq', 'explicit enabled provider is preserved');
assert(providerErrorCode(() => resolveProviderChoice(provRows, 'sarvam', '', mockRead)) === 'AI_PROVIDER_NOT_CONFIGURED', 'disabled explicit override is rejected');
assert(providerErrorCode(() => resolveProviderChoice([], 'groq', '', mockRead)) === 'AI_PROVIDER_NOT_CONFIGURED', 'missing explicit override is rejected');
assert(resolveProviderChoice([], undefined, '', mockRead).provider === 'local_ai', 'intentional no-selection default remains local');
assert(resolveProviderChoice(provRows, 'local_ai', '', mockRead).provider === 'local_ai', 'explicit built-in local provider without a saved row remains available');
assert(providerErrorCode(() => resolveProviderChoice([...provRows, provRow('local_ai', false, false)], 'local_ai', '', mockRead)) === 'AI_PROVIDER_NOT_CONFIGURED', 'explicit disabled local row is not replaced by the built-in default');
assert(providerErrorCode(() => resolveProviderChoice(provRows, 'groq', '', () => '')) === 'AI_PROVIDER_KEY_REQUIRED', 'empty key does not choose local or alternate provider');
assert(resolveProviderChoice([{ ...provRows[1], model: '' }], 'gemini', '', mockRead).model === AI_PROVIDER_DEFAULTS.gemini, 'blank saved Gemini model resolves canonical default');
assert(providerErrorCode(() => resolveProviderChoice([{ ...provRow('oracle', true), model: '' }], 'oracle', '', mockRead)) === 'AI_PROVIDER_MODEL_REQUIRED', 'Oracle missing model is rejected');
assert(providerErrorCode(() => resolveProviderChoice(provRows, 'groq', '', () => { throw new Error('synthetic unreadable key'); })) === 'AI_PROVIDER_KEY_UNREADABLE', 'unreadable key gets a distinct code, never a different provider');

// H2: probe failures carry real categories, not one generic message
assert(probeFailureForStatus(401).code === 'AI_PROVIDER_KEY_INVALID' && probeFailureForStatus(401).status === 400, 'probe 401 -> key-invalid category (H2)');
assert(probeFailureForStatus(403).code === 'AI_PROVIDER_ACCESS_DENIED', 'probe 403 -> access denied, not necessarily invalid key (H2)');
assert(probeFailureForStatus(404).code === 'AI_PROVIDER_MODEL_NOT_FOUND', 'probe 404 -> model-not-found category (H2)');
assert(probeFailureForStatus(429).code === 'AI_PROVIDER_QUOTA_OR_RATE_LIMIT' && probeFailureForStatus(429).status === 429, 'probe 429 -> quota/rate-limit category with 429 (H2)');
assert(probeFailureForStatus(503).code === 'AI_PROVIDER_UPSTREAM_DOWN' && probeFailureForStatus(503).status === 502, 'probe 5xx -> provider-down category (H2)');
assert(probeFailureForStatus(400).code === 'AI_PROVIDER_TEST_FAILED' && probeFailureForStatus(400).status === 400, 'probe other 4xx keeps generic test-failed (H2)');
assert(probeFailureForNetwork({ name: 'TimeoutError' }).code === 'AI_PROVIDER_TIMEOUT', 'probe timeout (DOMException name) -> timeout category (H2)');
assert(probeFailureForNetwork(Object.assign(new Error('x'), { cause: { name: 'TimeoutError' } })).code === 'AI_PROVIDER_TIMEOUT', 'probe timeout via cause -> timeout category (H2)');
assert(probeFailureForNetwork({ cause: { name: 'AbortError' } }).code === 'AI_PROVIDER_TIMEOUT', 'probe abort via cause -> timeout category (H2)');
assert(probeFailureForNetwork(new TypeError('fetch failed')).code === 'AI_PROVIDER_UNREACHABLE', 'probe network failure -> unreachable category (H2)');
{
  const code = await probeProvider({ provider: 'bogus' as never, apiKey: 'synthetic', model: 'm' })
    .then(() => undefined, (e: unknown) => (e as { code?: string }).code);
  assert(code === 'INVALID_INPUT', 'unknown provider rejected before any fetch (L19)');
}
{
  const originalFetch = globalThis.fetch;
  let cancelled = false;
  globalThis.fetch = (async () => ({
    ok: true,
    status: 200,
    body: { cancel: async () => { cancelled = true; } },
  })) as unknown as typeof fetch;
  try {
    const res = await probeProvider({ provider: 'groq', apiKey: 'synthetic', model: 'synthetic-model' });
    assert(res.provider === 'groq' && res.model === 'synthetic-model', 'probe success returns provider/model');
    assert(cancelled, 'probe drains response body on success (H2)');
  } finally {
    globalThis.fetch = originalFetch;
  }
}
{
  const originalFetch = globalThis.fetch;
  globalThis.fetch = (async (url: string, init: RequestInit) => {
    assert(url === 'https://opencode.ai/inference/openai/v1/chat/completions', 'OpenCode probe uses documented Console endpoint');
    const body = JSON.parse(String(init.body));
    assert(body.model === 'synthetic-model', 'OpenCode probe preserves selected model');
    assert(init.redirect === 'error', 'OpenCode probe keeps redirect protection');
    return { ok: false, status: 403, body: { cancel: async () => undefined } };
  }) as unknown as typeof fetch;
  try {
    const failure = await probeProvider({ provider: 'opencode', apiKey: 'synthetic', model: 'synthetic-model' })
      .then(() => undefined, (e: unknown) => (e as { code?: string }).code);
    assert(failure === 'AI_PROVIDER_ACCESS_DENIED', 'OpenCode entitlement rejection is not hidden or retried');
  } finally {
    globalThis.fetch = originalFetch;
  }
}
{
  const originalFetch = globalThis.fetch;
  let cancelled = false;
  globalThis.fetch = (async () => ({
    ok: false,
    status: 429,
    body: { cancel: async () => { cancelled = true; } },
  })) as unknown as typeof fetch;
  try {
    const failure = await probeProvider({ provider: 'groq', apiKey: 'synthetic', model: 'synthetic-model' })
      .then(() => null, (e: unknown) => e as { code?: string; status?: number });
    assert(failure?.code === 'AI_PROVIDER_QUOTA_OR_RATE_LIMIT' && failure?.status === 429, 'probe surfaces quota category end-to-end (H2)');
    assert(cancelled, 'probe drains response body on HTTP failure (H2)');
  } finally {
    globalThis.fetch = originalFetch;
  }
}

// H1(a): row से test करने पर saved project/location/region/model/key fallback होते हैं
const savedVertex: AiProviderRow = {
  ...provRow('vertex', true),
  model: 'saved-model',
  project: 'saved-project',
  location: 'europe-west1',
  region: null,
  api_key_encrypted: 'synthetic-encrypted',
};
{
  const rowTest = resolveTestProviderConfig(
    { provider: 'vertex', apiKey: '', model: '' },
    savedVertex,
    () => 'synthetic-saved-key'
  );
  assert(rowTest.apiKey === 'synthetic-saved-key', 'row test: saved key decrypt fallback (H1a)');
  assert(rowTest.model === 'saved-model', 'row test: saved model fallback (H1a)');
  assert(rowTest.project === 'saved-project', 'row test: saved project fallback (H1a)');
  assert(rowTest.location === 'europe-west1', 'row test: saved location fallback (H1a)');
  const explicitClear = resolveTestProviderConfig(
    { provider: 'vertex', apiKey: 'typed-key', model: 'typed-model', project: '', location: 'us-central1' },
    savedVertex,
    () => { throw new Error('must not decrypt when key typed'); }
  );
  assert(explicitClear.project === undefined, 'explicit empty project clears instead of saved fallback (H14)');
  assert(explicitClear.location === 'us-central1' && explicitClear.apiKey === 'typed-key', 'typed values win over saved row');
  assert(
    providerErrorCode(() => resolveTestProviderConfig({ provider: 'vertex', apiKey: '', model: '' }, savedVertex, () => { throw new Error('synthetic decrypt fail'); })) === 'INVALID_INPUT',
    'unreadable saved key on test gets a clear error, not a silent different config'
  );
}

// H14: save पर absent field पुरानी value रखता है, explicit empty clear करता है
assert(resolveSavedProviderField(undefined, 'europe-west1') === 'europe-west1', 'absent field keeps saved value (H14)');
assert(resolveSavedProviderField('', 'europe-west1') === null, 'explicit empty field clears saved value (H14)');
assert(resolveSavedProviderField('us-central1', 'europe-west1') === 'us-central1', 'new field value replaces saved (H14)');
assert(resolveSavedProviderField(undefined, null) === null, 'absent field + no saved value stays null');

// L24: disabled provider default नहीं बन सकता
assert(
  providerErrorCode(() => assertProviderDefaultEnabled(false, true)) === 'INVALID_INPUT',
  'disabled + default rejected at save (L24)'
);
assertProviderDefaultEnabled(true, true);
assertProviderDefaultEnabled(false, false);
assert(true, 'enabled/default combinations accepted (L24)');
assert(!resolveProviderDefault(false, undefined, undefined, 0), 'first disabled provider with no default request saves as nondefault');
assert(resolveProviderDefault(true, undefined, undefined, 0), 'first enabled provider still defaults when not specified');
assert(!resolveProviderDefault(true, false, undefined, 0), 'explicit false wins over auto-default');
assert(!resolveProviderDefault(false, undefined, true, 1), 'disabling existing default without explicit default flag clears it');
assert(!resolveProviderDefault(true, undefined, false, 1), 'existing nondefault remains nondefault');
assert(providerErrorCode(() => resolveProviderDefault(false, true, undefined, 0)) === 'INVALID_INPUT', 'explicit disabled default still rejected');

const originalQuery = db.query;
try {
  db.query = async () => { throw new Error('synthetic DB unavailable'); };
  const code = await resolveUserAiProvider('synthetic-user', 'groq').then(() => undefined, error => (error as { code?: string }).code);
  assert(code === 'AI_PROVIDER_CONFIG_UNAVAILABLE', 'DB failure cannot silently choose another provider');
} finally {
  db.query = originalQuery;
}


const kbCtx = formatKnowledgeContext([
  { id: 'kb1', user_id: 'u1', name: 'GitHub Docs', created_at: '2026-01-01T00:00:00Z', updated_at: '2026-01-01T00:00:00Z',
    documents: [{ id: 'd1', kb_id: 'kb1', user_id: 'u1', title: 'README', body: 'x'.repeat(5000), source: 'connector', source_ref: 'github:repo', created_at: '2026-01-01T00:00:00Z' }] } as never,
]);
assert(kbCtx.includes('GitHub Docs') && kbCtx.includes('README'), 'kb context includes kb name and doc title');
assert(!kbCtx.includes('x'.repeat(5000)), 'kb context caps per-document body');
assert(formatKnowledgeContext([]) === '', 'kb context empty when no knowledge bases');
const kbTruncCtx = formatKnowledgeContext([
  { id: 'kb2', user_id: 'u1', name: 'Big KB', created_at: '2026-01-01T00:00:00Z', updated_at: '2026-01-01T00:00:00Z',
    documents: [{ id: 'd9', kb_id: 'kb2', user_id: 'u1', title: 'Long', body: 'y'.repeat(5000), source: 'manual', source_ref: null, created_at: '2026-01-01T00:00:00Z' }] } as never,
]);
assert(kbTruncCtx.includes('छोड़े गए'), 'kb context notes truncation to the agent');
const kbSmallCtx = formatKnowledgeContext([
  { id: 'kb3', user_id: 'u1', name: 'Small KB', created_at: '2026-01-01T00:00:00Z', updated_at: '2026-01-01T00:00:00Z',
    documents: [{ id: 'd10', kb_id: 'kb3', user_id: 'u1', title: 'Short', body: 'tiny', source: 'manual', source_ref: null, created_at: '2026-01-01T00:00:00Z' }] } as never,
]);
assert(!kbSmallCtx.includes('छोड़े गए'), 'kb context has no truncation note when complete');
process.env.COWORK_LANGGRAPH_SECRET = 'test-internal-secret';
const intNoSecret = await app.request('/api/v1/cowork/internal/mcp/tools/list', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}' });
assert(intNoSecret.status === 401, 'internal mcp list requires shared secret');
const intWrong = await app.request('/api/v1/cowork/internal/mcp/tools/list', { method: 'POST', headers: { 'Content-Type': 'application/json', 'x-cowork-secret': 'wrong' }, body: '{}' });
assert(intWrong.status === 401, 'internal mcp list rejects wrong secret');
const intOk = await app.request('/api/v1/cowork/internal/mcp/tools/list', { method: 'POST', headers: { 'Content-Type': 'application/json', 'x-cowork-secret': 'test-internal-secret' }, body: '{}' });
assert(intOk.status === 400, 'internal mcp list validates userId after secret check');
delete process.env.COWORK_LANGGRAPH_SECRET;

// 7d. Chat mentions parsing (pure validation) + mention formatting
assert(parseChatMentions(undefined) === undefined, 'mentions undefined stays undefined');
const parsedMentions = parseChatMentions([{ type: 'kb', id: 'kb-1' }, { type: 'connector', provider: 'github' }, { type: 'mcp', id: 's1', toolName: 'fetch_doc', args: { id: '42' } }]);
assert(parsedMentions?.length === 3 && parsedMentions[2].toolName === 'fetch_doc', 'mentions parse kb connector mcp');
let mentionThrew = false;
try { parseChatMentions([{ type: 'bogus' }]); } catch { mentionThrew = true; }
assert(mentionThrew, 'invalid mention type rejected');
mentionThrew = false;
try { parseChatMentions([{ type: 'mcp', id: 's1' }]); } catch { mentionThrew = true; }
assert(mentionThrew, 'mcp mention without toolName rejected');
mentionThrew = false;
try { parseChatMentions([{ type: 'mcp', id: 's1', toolName: 't', args: [1, 2] }]); } catch { mentionThrew = true; }
assert(mentionThrew, 'mcp mention with array args rejected');
const mentionCtx = formatMentionContext('GitHub (live)', [{ title: 'repo/README', body: 'hello-live', sourceRef: 'github:owner/repo' }]);
assert(mentionCtx.includes('[GitHub (live)]') && mentionCtx.includes('repo/README') && mentionCtx.includes('hello-live'), 'mention context formats label title body');
assert(formatMentionContext('X', []) === '', 'mention context empty for no docs');
const plainGh = detectPlainTextMentions('@github me nasven-system repo dekho');
assert(plainGh.length === 1 && plainGh[0].provider === 'github', 'plain-text @github detected');
const plainZoho = detectPlainTextMentions('@Zoho Books ke invoices batao');
assert(plainZoho.length === 1 && plainZoho[0].provider === 'zoho_books', 'plain-text @zoho books detected');
assert(detectPlainTextMentions('mail user@gmail.com par bhejo').length === 0, 'email-like @gmail token not a mention');
const mergedMentions = withPlainTextMentions([{ type: 'connector', provider: 'github', organizationId: '60093469161' }], '@github aur @slack dekho');
assert(
  mergedMentions.length === 2 && mergedMentions[0].organizationId === '60093469161' && mergedMentions[1].provider === 'slack',
  'structured mention wins, plain-text fills gaps without duplicates'
);

// 7e. Zoho Mail/Projects provider config (env-gated, pure URL building)
process.env.ZOHO_MAIL_CLIENT_ID = 'test-zoho-mail-id';
process.env.ZOHO_MAIL_CLIENT_SECRET = 'test-zoho-mail-secret';
process.env.ZOHO_PROJECTS_CLIENT_ID = 'test-zoho-proj-id';
process.env.ZOHO_PROJECTS_CLIENT_SECRET = 'test-zoho-proj-secret';
assert(moreConnectorConfigured('zoho_mail') === true, 'zoho mail configured when env present');
assert(moreConnectorConfigured('zoho_projects') === true, 'zoho projects configured when env present');
const zmUrl = buildMoreConnectorAuthorizeUrl('zoho_mail', 'state123');
assert(zmUrl.startsWith('https://accounts.zoho.in/oauth/v2/auth') && zmUrl.includes('ZohoMail.messages.READ') && zmUrl.includes('state=state123'), 'zoho mail authorize url shape');
const zpUrl = buildMoreConnectorAuthorizeUrl('zoho_projects', 'state456');
assert(zpUrl.includes('ZohoProjects.projects.READ') && zpUrl.includes('ZohoProjects.portals.READ'), 'zoho projects authorize url scopes');
delete process.env.ZOHO_MAIL_CLIENT_ID;
delete process.env.ZOHO_MAIL_CLIENT_SECRET;
delete process.env.ZOHO_PROJECTS_CLIENT_ID;
delete process.env.ZOHO_PROJECTS_CLIENT_SECRET;
assert(moreConnectorConfigured('zoho_mail') === false, 'zoho mail unconfigured without env');

// 7f. MCP OAuth discovery URLs + PKCE (pure)
const disc = discoveryUrls('https://projects.zohomcp.in/mcp/message');
assert(disc.prmUrls[0] === 'https://projects.zohomcp.in/.well-known/oauth-protected-resource/mcp/message', 'prm path-inserted candidate first');
assert(disc.prmUrls[1] === 'https://projects.zohomcp.in/.well-known/oauth-protected-resource', 'prm origin candidate second');
assert(disc.asMetadataUrls('https://projects.zohomcp.in')[0] === 'https://projects.zohomcp.in/.well-known/oauth-authorization-server', 'as metadata url shape');
const verifier = 'test-verifier-value-12345678901234567890abcd';
const expectedChallenge = createHash('sha256').update(verifier).digest('base64url');
assert(pkceChallenge(verifier) === expectedChallenge, 'pkce S256 challenge matches sha256');

// 8. Integrations: routes require login
for (const [label, path, method] of [
  ['integrations list', '/api/v1/cowork/integrations', 'GET'],
  ['mcp save', '/api/v1/cowork/integrations/mcp', 'POST'],
  ['custom api save', '/api/v1/cowork/integrations/apis', 'POST'],
  ['document attach', '/api/v1/cowork/knowledge-bases/00000000-0000-0000-0000-000000000000/documents/attach', 'POST'],
] as const) {
  const res = await app.request(path, { method, headers: { 'Content-Type': 'application/json' }, body: method === 'POST' ? '{}' : undefined });
  assert(res.status === 401, `${label} requires login`, `got ${res.status}`);
}

// 9. Integration URL validation
assert(safeIntegrationUrl('https://mcp.example.com/rpc') === 'https://mcp.example.com/rpc', 'https integration url ok');
assert(safeIntegrationUrl('http://localhost:8080/mcp') === 'http://localhost:8080/mcp', 'loopback http url ok');
let threw = false;
try { safeIntegrationUrl('http://mcp.example.com/rpc'); } catch { threw = true; }
assert(threw, 'non-loopback http url rejected');
threw = false;
try { safeIntegrationUrl('https://user:pass@example.com'); } catch { threw = true; }
assert(threw, 'credentials in url rejected');

// 10. SSRF guard for document URLs
assert(assertPublicHttpsUrl('https://docs.example.com/guide.txt').hostname === 'docs.example.com', 'public https doc url allowed');
const ssrfBad = [
  'http://docs.example.com/a',
  'https://127.0.0.1/a',
  'https://192.168.1.5/a',
  'https://localhost/a',
  'https://10.0.0.2/a',
  // bypass forms the old check missed:
  'https://169.254.169.254/latest/meta-data', // cloud metadata
  'https://2130706433/a', // decimal 127.0.0.1
  'https://0x7f.1/a', // hex 127.0.0.1
  'https://[::ffff:127.0.0.1]/a', // ipv4-mapped ipv6
  'https://[::ffff:7f00:1]/a',
  'https://[::1]/a',
  'https://100.64.0.1/a', // CGNAT
  'https://198.18.0.1/a', // benchmarking
  'https://0.0.0.0/a',
  'https://sub.localhost/a',
  'https://224.0.0.1/a', // multicast
  'https://[64:ff9b::7f00:1]/a', // NAT64
  'https://[ff02::1]/a', // IPv6 multicast
  'https://[100::1]/a', // IPv6 discard-only
];
for (const bad of ssrfBad) {
  threw = false;
  try { assertPublicHttpsUrl(bad); } catch { threw = true; }
  assert(threw, `private/insecure doc url rejected: ${bad}`);
}
{
  let fetched = false;
  const adapter: PinnedHttpAdapter = {
    lookup: async () => [{ address: '203.0.113.10', family: 4 }, { address: '127.0.0.1', family: 4 }],
    fetch: async () => { fetched = true; return { status: 200, contentType: 'text/plain', body: 'ok' }; },
  };
  setPinnedHttpAdapter(adapter);
  threw = false;
  try { await resolvePinnedPublicUrl('https://example.com/document'); } catch { threw = true; }
  assert(threw && !fetched, 'mixed public/private DNS answers fail closed before transport');
  adapter.lookup = async () => [{ address: '203.0.113.10', family: 4 }];
  const resolved = await resolvePinnedPublicUrl('https://example.com/document');
  assert(resolved.pinned?.address === '203.0.113.10', 'validated DNS address is pinned');
  setPinnedHttpAdapter(new WorkersPinnedHttpAdapter());
  threw = false;
  try { await fetchPinnedHttps(resolved.url, resolved.pinned, { headers: {}, maxBytes: 100, timeoutMs: 1000 }); }
  catch (error) { threw = error instanceof Error && !error.message.includes('UNSUPPORTED'); }
  assert(threw, 'retired Workers transport fails closed without leaking adapter details');
  let oauthPinned = '';
  let oauthBody = '';
  setPinnedHttpAdapter({
    lookup: async () => [{ address: '203.0.113.10', family: 4 }],
    fetch: async (_url, pinned, opts) => {
      oauthPinned = pinned?.address ?? '';
      oauthBody = opts.body ?? '';
      return { status: 200, contentType: 'application/json', body: '{"access_token":"test-access","expires_in":3600}' };
    },
  });
  const oauth = await refreshOAuthTokens('https://oauth.example.com/token', { refreshToken: 'test-refresh', clientId: 'test-client' });
  assert(oauth.accessToken === 'test-access' && oauth.refreshToken === 'test-refresh', 'OAuth refresh parses pinned response');
  assert(oauthPinned === '203.0.113.10' && oauthBody.includes('refresh_token=test-refresh'), 'OAuth POST uses pinned adapter with form body');
  setPinnedHttpAdapter(null);
}
{
  const server: CoworkMcpServerRow = {
    id: 'mcp-test', user_id: 'test-user', name: 'Test MCP', transport: 'streamable_http',
    url: 'https://mcp.example.com/rpc', auth_header_name: null, auth_value_encrypted: null,
    enabled: true, last_status: null, last_checked_at: null, oauth_client_id: null,
    oauth_client_secret_encrypted: null, oauth_access_token_encrypted: null,
    oauth_refresh_token_encrypted: null, oauth_expires_at: null, oauth_token_endpoint: null,
    oauth_scope: null, oauth_pkce_verifier_encrypted: null, created_at: new Date(), updated_at: new Date(),
  };
  let requests = 0;
  let sessionSeen = false;
  setPinnedHttpAdapter({
    lookup: async () => [{ address: '203.0.113.10', family: 4 }],
    fetch: async (_url, pinned, opts) => {
      requests++;
      if (pinned?.address !== '203.0.113.10') throw new Error('missing DNS pin');
      const method = (JSON.parse(opts.body ?? '{}') as { method?: string }).method;
      if (method === 'tools/list') sessionSeen = opts.headers['Mcp-Session-Id'] === 'session-test';
      const result = method === 'tools/list' ? { tools: [{ name: 'safe-tool' }] } : {};
      return { status: 200, contentType: 'application/json', body: JSON.stringify({ result }), sessionId: 'session-test' };
    },
  });
  const tools = await listMcpTools(server);
  assert(tools[0]?.name === 'safe-tool' && requests === 3 && sessionSeen, 'MCP RPC uses pinned transport and retains session');
  setPinnedHttpAdapter({
    lookup: async () => [{ address: '203.0.113.10', family: 4 }, { address: '127.0.0.1', family: 4 }],
    fetch: async () => { requests++; throw new Error('must not connect'); },
  });
  threw = false;
  try { await listMcpTools(server); } catch { threw = true; }
  assert(threw && requests === 3, 'MCP RPC rejects private DNS answer before request');
  let invalidStatus = 0;
  try { await listMcpTools({ ...server, url: 'https://10.0.0.1/rpc' }); }
  catch (error) { invalidStatus = error instanceof CoworkError ? error.status : 0; }
  assert(invalidStatus === 400, 'MCP invalid URL retains validation status');
  setPinnedHttpAdapter({
    lookup: async () => [{ address: '203.0.113.10', family: 4 }],
    fetch: async () => { throw new Error('private upstream detail'); },
  });
  let unreachableCode = '';
  try { await listMcpTools(server); }
  catch (error) { unreachableCode = error instanceof CoworkError ? error.code : ''; }
  assert(unreachableCode === 'INTEGRATION_UNREACHABLE', 'MCP transport failure maps to safe error');
  setPinnedHttpAdapter(null);
  const originalFetch = globalThis.fetch;
  let localCalls = 0;
  globalThis.fetch = async (input, init) => {
    if (String(input).includes('localhost:7777/') && init?.method === 'POST') localCalls++;
    return new Response(JSON.stringify({ result: { tools: [{ name: 'local-tool' }] } }), {
      status: 200, headers: { 'content-type': 'application/json' },
    });
  };
  try {
    const localTools = await listMcpTools({ ...server, url: 'http://localhost:7777/rpc' });
    const localTlsTools = await listMcpTools({ ...server, url: 'https://localhost:7777/rpc' });
    assert(localCalls === 6 && localTools[0]?.name === 'local-tool' && localTlsTools[0]?.name === 'local-tool', 'HTTP and HTTPS loopback MCP RPC remain available');
  } finally {
    globalThis.fetch = originalFetch;
  }
}

// Legacy SSE must retain the validated address for both halves of its handshake.
{
  let postedTo = '';
  let postedPin = '';
  let closed = false;
  const encoder = new TextEncoder();
  setPinnedHttpAdapter({
    lookup: async () => [{ address: '203.0.113.10', family: 4 }],
    openStream: async (_url, pinned) => {
      assert(pinned?.address === '203.0.113.10', 'SSE GET uses validated DNS address');
      return {
        status: 200,
        chunks: (async function* () {
          yield encoder.encode('data: /messages\n\n');
          yield encoder.encode('data: {"jsonrpc":"2.0","id":7,"result":{}}\n\n');
        })(),
        close: () => { closed = true; },
      };
    },
    fetch: async (url, pinned) => {
      postedTo = url.toString();
      postedPin = pinned?.address ?? '';
      return { status: 202, contentType: '', body: '' };
    },
  });
  const result = await sseRpc('https://mcp.example.com/sse', {}, { jsonrpc: '2.0', id: 7, method: 'tools/list' });
  assert((result as { id?: number }).id === 7 && postedTo === 'https://mcp.example.com/messages' && postedPin === '203.0.113.10' && closed,
    'SSE POST retains GET pin and closes stream');
  postedTo = '';
  setPinnedHttpAdapter({
    lookup: async () => [{ address: '203.0.113.10', family: 4 }],
    openStream: async () => ({ status: 200, chunks: (async function* () {
      yield encoder.encode('data: https://other.example.com/messages\n\n');
    })(), close: () => undefined }),
    fetch: async (url) => { postedTo = url.toString(); return { status: 202, contentType: '', body: '' }; },
  });
  threw = false;
  try { await sseRpc('https://mcp.example.com/sse', {}, { id: 8, method: 'tools/list' }); } catch { threw = true; }
  assert(threw && !postedTo, 'SSE rejects cross-origin endpoint before POST');
  let openedPrivate = false;
  let postedPrivate = false;
  setPinnedHttpAdapter({
    lookup: async () => [{ address: '127.0.0.1', family: 4 }],
    openStream: async () => { openedPrivate = true; throw new Error('must not open'); },
    fetch: async () => { postedPrivate = true; throw new Error('must not post'); },
  });
  threw = false;
  try { await sseRpc('https://mcp.example.com/sse', {}, { id: 8, method: 'tools/list' }); } catch { threw = true; }
  assert(threw && !openedPrivate && !postedPrivate, 'SSE rejects private DNS before connecting');
  setPinnedHttpAdapter(null);
}

// 11. Custom API document extraction
assert(resolvePath({ data: { documents: [{ title: 'x' }] } }, 'data.documents') instanceof Array, 'resolvePath nested');
assert(resolvePath({ items: [] }, 'missing') === undefined, 'resolvePath missing -> undefined');
const extracted = documentsFromJson(
  { documents: ['   ', { title: 'नीति', content: 'सामग्री' }, { name: 'Only body', text: 'नमूना' }, { title: 'skip' }] },
  'documents',
  'test-ref'
);
assert(extracted.length === 2 && extracted[0].title === 'नीति' && extracted[0].body === 'सामग्री', 'documentsFromJson maps title/content');
assert(extracted[1].title === 'Only body', 'documentsFromJson accepts name/text');
threw = false;
try { documentsFromJson({ documents: [{ title: 'empty' }] }, 'documents', 'r'); } catch { threw = true; }
assert(threw, 'documentsFromJson rejects body-less items');

// Terminal SSE follows upstream completion and bounded best-effort metadata.
{
  const watchdog = setTimeout(() => { console.error('FAIL: SSE finalization did not settle'); process.exit(1); }, 5000);
  const order: string[] = [];
  let releaseTouch!: () => void;
  let startedTouch!: () => void;
  const metadataGate = new Promise<void>((resolve) => { releaseTouch = resolve; });
  const metadataStarted = new Promise<void>((resolve) => { startedTouch = resolve; });
  async function* events(): AsyncGenerator<CoworkStreamEvent> {
    yield { type: 'delta', text: 'sample' };
    yield { type: 'done', reply: 'sample complete' };
    order.push('upstream finished');
  }
  const response = CoworkConversationsController.createCoworkSseBody(events(), async () => {
    order.push('metadata started');
    startedTouch();
    await metadataGate;
    order.push('metadata finished');
  });
  const reader = response.getReader();
  const decoder = new TextDecoder();
  const first = await reader.read();
  assert(decoder.decode(first.value).includes('"type":"delta"'), 'SSE relays deltas before terminal work');
  let terminalDelivered = false;
  const terminal = reader.read().then((value) => { terminalDelivered = true; return value; });
  await metadataStarted;
  assert(!terminalDelivered && order.join('|') === 'upstream finished|metadata started', 'upstream finalized and metadata still pending before done');
  releaseTouch();
  const reply = await terminal;
  assert(decoder.decode(reply.value).includes('"type":"done"') && order[2] === 'metadata finished', 'SSE emits done after metadata settles');
  await reader.cancel();
  assert(order.join('|') === 'upstream finished|metadata started|metadata finished', 'post-done client cancellation cannot skip or repeat finalization');
  const fallback = CoworkConversationsController.createCoworkSseBody(events(), async () => { throw new Error('synthetic metadata failure'); });
  const fallbackReader = fallback.getReader();
  await fallbackReader.read();
  const fallbackDone = await fallbackReader.read();
  assert(decoder.decode(fallbackDone.value).includes('"type":"done"'), 'best-effort metadata failure does not discard completed reply');
  await fallbackReader.cancel();

  const stuck = CoworkConversationsController.createCoworkSseBody(
    events(), () => new Promise<void>(() => {}), 10
  ).getReader();
  await stuck.read();
  const stuckReply = await stuck.read();
  assert(decoder.decode(stuckReply.value).includes('"type":"done"'), 'stuck optional metadata cannot block terminal done');
  await stuck.cancel();

  async function* lateFailure(): AsyncGenerator<CoworkStreamEvent> {
    yield { type: 'done', reply: 'completed despite late cleanup' };
    throw new Error('synthetic private cleanup detail');
  }
  let lateTouches = 0;
  const late = CoworkConversationsController.createCoworkSseBody(lateFailure(), async () => { lateTouches++; }).getReader();
  const lateReply = decoder.decode((await late.read()).value);
  assert(lateReply.includes('"type":"done"') && lateReply.includes('completed despite late cleanup'), 'late iterator rejection preserves completed reply');
  assert((await late.read()).done && lateTouches === 1, 'late failure yields no additional error frame or duplicate metadata');

  async function* earlyFailure(): AsyncGenerator<CoworkStreamEvent> {
    yield { type: 'delta', text: 'partial' };
    throw new Error('synthetic private upstream detail');
  }
  const early = CoworkConversationsController.createCoworkSseBody(earlyFailure(), async () => {}).getReader();
  await early.read();
  const earlyError = decoder.decode((await early.read()).value);
  assert(earlyError.includes('"type":"error"') && !earlyError.includes('private upstream detail'), 'pre-terminal failure remains a sanitized error');
  await early.cancel();
  clearTimeout(watchdog);
}

console.log(`\nCowork smoke: ${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
}

run().catch((e) => {
  console.error(e);
  process.exit(1);
});

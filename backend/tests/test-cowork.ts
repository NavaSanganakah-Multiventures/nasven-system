/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Cowork workspace smoke test (no network, no database):
 * 1. /api/v1/cowork/* is mounted and rejects anonymous calls (single login).
 * 2. graphForSkills maps skill-carrying agents to skill_agent.
 * 3. extractReplyText reads string and block-form AI messages.
 * 4. validateContent accepts text and image blocks, rejects junk.
 */

import { app } from '../services/core-api/src/index';
import {
  extractReplyText,
  graphForSkills,
} from '../services/core-api/src/modules/cowork/cowork.service';
import { VALID_GRAPHS } from '../services/core-api/src/modules/cowork/cowork.types';
import { validateContent } from '../services/core-api/src/modules/cowork/cowork-validate';
import {
  cronExpressionValid,
  cronMatches,
  cronMinIntervalOk,
  isScheduleDue,
} from '../services/core-api/src/modules/cowork/cowork-cron';
import { formatUserSkillsContext } from '../services/core-api/src/modules/cowork/cowork-skills.service';
import { extractUsageFromMessages } from '../services/core-api/src/modules/cowork/cowork-usage.service';
import { integrations } from '../services/core-api/src/core/config/env.integrations';
import {
  zohoBooksConfigured,
  ZOHO_BOOKS_SCOPE,
} from '../services/core-api/src/modules/cowork/cowork-connectors';
import {
  AI_PROVIDERS,
  AI_PROVIDER_DEFAULTS,
  AI_PROVIDER_LOCATION_RE,
  isAiProvider,
  maskApiKey,
  providerHeaders,
} from '../services/core-api/src/modules/cowork/cowork-ai';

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
assert(ZOHO_BOOKS_SCOPE === 'ZohoBooks.invoices.READ', 'zoho scope is least-privilege read');

// 7. Zoho configured flag follows env
delete process.env.ZOHO_BOOKS_CLIENT_ID;
delete process.env.ZOHO_BOOKS_CLIENT_SECRET;
assert(!zohoBooksConfigured(), 'zoho not configured without env');
process.env.ZOHO_BOOKS_CLIENT_ID = 'cid';
process.env.ZOHO_BOOKS_CLIENT_SECRET = 'csecret';
assert(zohoBooksConfigured(), 'zoho configured with both env vars');
delete process.env.ZOHO_BOOKS_CLIENT_ID;
delete process.env.ZOHO_BOOKS_CLIENT_SECRET;

// 8. Router composition: connectors are auth-gated, OAuth callback is public
const connList = await app.request('/api/v1/cowork/connectors');
assert(connList.status === 401, 'connectors list requires login', `got ${connList.status}`);
const connInv = await app.request('/api/v1/cowork/connectors/zoho-books/invoices?organization_id=1');
assert(connInv.status === 401, 'zoho invoices requires login', `got ${connInv.status}`);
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
const usageParsed = extractUsageFromMessages([
  { type: 'ai', usage_metadata: { input_tokens: 10, output_tokens: 5 } },
  { type: 'ai', usage_metadata: { prompt_tokens: 12, completion_tokens: 9 } },
]);
assert(
  usageParsed.tokensIn === 12 && usageParsed.tokensOut === 9,
  'extractUsageFromMessages last-wins',
  JSON.stringify(usageParsed)
);
assert(extractUsageFromMessages([]).tokensIn === 0, 'extractUsageFromMessages empty -> zeros');
const usageMeRes = await app.request('/api/v1/cowork/usage/me');
assert(usageMeRes.status === 401, 'usage/me requires login', `got ${usageMeRes.status}`);
const usageAdminRes = await app.request('/api/v1/cowork/usage/admin/overview');
assert(usageAdminRes.status === 401, 'usage admin overview requires login', `got ${usageAdminRes.status}`);

// 11. AI providers metadata, masking, transient headers + auth-gated routes
assert(AI_PROVIDERS.length === 6, 'six AI providers supported', `got ${AI_PROVIDERS.length}`);
assert(isAiProvider('groq') && !isAiProvider('evil'), 'provider allowlist enforced');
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
assert(Object.keys(providerHeaders(null)).length === 0, 'no headers without config');
assert(
  Object.keys(providerHeaders({ provider: 'groq', apiKey: '', model: 'm' })).length === 0,
  'no headers without API key'
);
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
  Object.keys(phMin).length === 2 &&
    !('x-cowork-ai-model' in phMin) &&
    !('x-cowork-ai-project' in phMin),
  'provider headers omit empty optional fields'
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

console.log(`\nCowork smoke: ${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
}

run().catch((e) => {
  console.error(e);
  process.exit(1);
});

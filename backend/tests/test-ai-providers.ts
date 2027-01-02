/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Integration Test: AI provider capability report
 *
 * Verifies that:
 * 1. Every provider is reported, and `installable` is false everywhere — the
 *    platform can never provision a model by itself (Rule 08 §10).
 * 2. The local (rented GPU) node reports COMING_SOON while it is not provisioned.
 * 3. An enabled-but-unreachable node reports UNAVAILABLE instead of hanging.
 * 4. Cloud providers without keys report NOT_CONFIGURED.
 * 5. The chain keeps `local` before `deterministic`, so the fallback stays last.
 * 6. With no provider configured, text generation still answers via the
 *    deterministic adapter (the product never hard-fails on AI).
 * 7. The capability endpoint is mounted and requires authentication.
 * 8. Catalyst stays fail-closed: credentials or an AppSail port never enable a
 *    simulated answer, a made-up confidence, or any network call.
 *
 * No network, no database: the unreachable node is a closed local port.
 */

import { app } from '../services/core-api/src/index';
import { AiOrchestrator } from '../services/core-api/src/modules/ai/ai.orchestrator';
import { CatalystAiAdapter } from '../services/core-api/src/modules/ai/adapters/catalyst.adapter';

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

const clearLocalEnv = () => {
  delete process.env.LOCAL_AI_ENABLED;
  delete process.env.LOCAL_AI_BASE_URL;
  delete process.env.LOCAL_AI_MODEL;
};

const clearCloudKeys = () => {
  delete process.env.GEMINI_API_KEY;
  delete process.env.CLOUDFLARE_API_TOKEN;
  delete process.env.CLOUDFLARE_ACCOUNT_ID;
  delete process.env.CATALYST_AI_TOKEN;
  delete process.env.CATALYST_PROJECT_ID;
};

async function testUnprovisionedNode() {
  console.log('--- 1. No rented node yet -> COMING_SOON ---');
  clearLocalEnv();
  clearCloudKeys();

  const orchestrator = AiOrchestrator.getInstance();
  const capabilities = await orchestrator.getCapabilities();

  assert(Array.isArray(capabilities) && capabilities.length >= 5, 'All five providers are reported', String(capabilities.length));
  assert(
    capabilities.every((capability) => capability.installable === false),
    'installable is false for every provider (no auto-provisioning)'
  );

  const local = capabilities.find((capability) => capability.provider === 'local');
  assert(local?.state === 'COMING_SOON', 'An unprovisioned local node reports COMING_SOON', local?.state);
  assert(local?.model === null, 'COMING_SOON does not advertise a model', String(local?.model));
  assert(/provision/i.test(local?.note || ''), 'The note explains what is missing', local?.note);

  const deterministic = capabilities.find((capability) => capability.provider === 'deterministic');
  assert(deterministic?.state === 'AVAILABLE', 'The deterministic fallback is always available');

  const gemini = capabilities.find((capability) => capability.provider === 'gemini');
  assert(gemini?.state === 'NOT_CONFIGURED', 'A cloud provider without a key is NOT_CONFIGURED', gemini?.state);
}

async function testEnabledButOfflineNode() {
  console.log('\n--- 2. Enabled but unreachable -> UNAVAILABLE (no hang) ---');
  process.env.LOCAL_AI_ENABLED = 'true';
  process.env.LOCAL_AI_BASE_URL = 'http://127.0.0.1:9'; // closed port
  process.env.LOCAL_AI_MODEL = 'qwen2.5:7b-instruct';

  const startedAt = Date.now();
  const capabilities = await AiOrchestrator.getInstance().getCapabilities();
  const elapsed = Date.now() - startedAt;
  const local = capabilities.find((capability) => capability.provider === 'local');

  assert(local?.state === 'UNAVAILABLE', 'An enabled but dead node reports UNAVAILABLE', local?.state);
  assert(/mesh|node/i.test(local?.note || ''), 'The note points at the node/mesh', local?.note);
  assert(elapsed < 6000, 'The health probe fails fast instead of hanging', `${elapsed}ms`);

  clearLocalEnv();
}

async function testChainOrder() {
  console.log('\n--- 3. Chain keeps the fallback last ---');
  const chain = AiOrchestrator.getInstance().getConfig().priorityChain;
  assert(chain.includes('local'), 'local is part of the chain', chain.join(' → '));
  assert(
    chain.indexOf('local') < chain.indexOf('deterministic'),
    'local sits before the deterministic fallback',
    chain.join(' → ')
  );
  assert(
    chain[chain.length - 1] === 'deterministic',
    'deterministic stays the last resort',
    chain.join(' → ')
  );

  const capabilities = await AiOrchestrator.getInstance().getCapabilities();
  const capProviders = capabilities.map((c) => c.provider);
  assert(
    capProviders.join(',') === chain.join(','),
    'Capabilities order matches priorityChain order',
    capProviders.join(' → ')
  );
}

async function testDeterministicFallback() {
  console.log('\n--- 4. No provider configured -> deterministic still answers ---');
  clearCloudKeys();
  clearLocalEnv();

  const result = await AiOrchestrator.getInstance().generateText({
    prompt: 'Aaj ki attendance ka summary do',
  });

  assert(result.provider === 'deterministic', 'Generation falls back to deterministic', result.provider);
  assert(typeof result.text === 'string' && result.text.length > 0, 'The fallback still returns text');
}

async function testCatalystFailClosed() {
  console.log('\n--- 6. Catalyst is fail-closed: credentials never enable canned answers ---');
  clearLocalEnv();
  clearCloudKeys();
  // Every signal the old adapter treated as "available": token, project, AppSail port.
  process.env.CATALYST_AI_TOKEN = 'test-placeholder-token';
  process.env.CATALYST_PROJECT_ID = 'test-placeholder-project';
  process.env.X_ZOHO_CATALYST_LISTEN_PORT = '9000';
  const realFetch = globalThis.fetch;
  let networkCalls = 0;
  globalThis.fetch = (async () => {
    networkCalls++;
    throw new Error('network must not be used');
  }) as typeof fetch;

  try {
    const adapter = new CatalystAiAdapter();
    assert((await adapter.isAvailable()) === false, 'Adapter is unavailable even with token, project and AppSail port');

    for (const [label, call] of [
      ['generateText', () => adapter.generateText({ prompt: 'hello' })],
      ['suggestReply', () => adapter.suggestReply({ ticketSubject: 's', customerMessage: 'm' })],
      ['analyzeLead', () => adapter.analyzeLead({ notes: 'urgent enterprise school' })],
    ] as const) {
      let error = '';
      let value: unknown = null;
      try {
        value = await call();
      } catch (err) {
        error = (err as Error).message;
      }
      assert(value === null && /NOT_CONFIGURED/.test(error), `${label} throws instead of returning a simulated answer`, error);
    }

    const orchestrator = AiOrchestrator.getInstance();
    const catalyst = (await orchestrator.getCapabilities()).find((c) => c.provider === 'catalyst');
    assert(catalyst?.state === 'NOT_CONFIGURED', 'Capability report shows catalyst NOT_CONFIGURED', catalyst?.state);

    const before = orchestrator.getConfig().catalystCurrentUsage;
    const gen = await orchestrator.generateText({ prompt: 'hello' }, 'catalyst');
    const reply = await orchestrator.suggestReply({ ticketSubject: 's', customerMessage: 'm' } as never, 'catalyst');
    const lead = await orchestrator.analyzeLead({ notes: 'urgent enterprise school' } as never, 'catalyst');
    assert(gen.provider !== 'catalyst' && !/Zoho Catalyst AI Engine/.test(gen.text), 'Explicit catalyst request never returns catalyst text', gen.provider);
    assert(reply.provider !== 'catalyst' && reply.confidence !== 0.92, 'suggestReply never returns the old catalyst answer or confidence 0.92', reply.provider);
    assert(lead.provider !== 'catalyst', 'analyzeLead never returns a catalyst-labelled score', lead.provider);
    assert(orchestrator.getConfig().catalystCurrentUsage === before, 'No Catalyst usage is counted');
    assert(networkCalls === 0, 'No network call is made', String(networkCalls));
  } finally {
    globalThis.fetch = realFetch;
    delete process.env.X_ZOHO_CATALYST_LISTEN_PORT;
    clearCloudKeys();
  }
}

async function testRoutes() {
  console.log('\n--- 5. Capability endpoint is mounted and guarded ---');
  const anonymous = await app.request('/api/v1/ai/capabilities');
  assert(anonymous.status === 401, 'Capabilities require authentication', `status=${anonymous.status}`);
}

async function run() {
  console.log('\n===== RUNNING AI PROVIDERS SUITE =====\n');

  await testUnprovisionedNode();
  await testEnabledButOfflineNode();
  await testChainOrder();
  await testDeterministicFallback();
  await testRoutes();
  await testCatalystFailClosed();

  console.log(`\n===== RESULT: ${passed} passed, ${failed} failed =====\n`);
  if (failed > 0) process.exit(1);
}

run().catch((err) => {
  console.error('[FATAL]', err);
  process.exit(1);
});

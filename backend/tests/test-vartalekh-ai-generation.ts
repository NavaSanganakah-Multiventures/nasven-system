/** Isolated editorial generation tests: no DB, real model, or publication. */
import assert from 'node:assert/strict';
import { generateEditorialJson, isEditorialInferenceProvider } from '../services/core-api/src/modules/vartalekh/ai-generation';

const available = (provider: string) => ({ provider, state: 'AVAILABLE' });
type Reply = { provider: string; text: string };

function fixture(caps: { provider: string; state: string }[], replies: Reply[]) {
  let calls = 0;
  let parses = 0;
  const source = {
    getCapabilities: async () => caps,
    generateText: async () => {
      const reply = replies[calls++];
      if (!reply) throw new Error('Unexpected generation');
      return reply;
    },
  };
  const parse = (text: string): Record<string, unknown> | null => {
    parses++;
    try { return JSON.parse(text); } catch { return null; }
  };
  return { run: () => generateEditorialJson(source, 'Example article', 'Example instruction', parse), calls: () => calls, parses: () => parses };
}

async function run() {
  assert.equal(isEditorialInferenceProvider('catalyst'), false);
  assert.equal(isEditorialInferenceProvider('deterministic'), false);
  assert.equal(isEditorialInferenceProvider('unknown'), false);
  for (const provider of ['cloudflare', 'gemini', 'local']) assert.equal(isEditorialInferenceProvider(provider), true);

  const templates = fixture([available('catalyst'), available('deterministic')], []);
  assert.deepEqual(await templates.run(), { ok: false, reason: 'unavailable' });
  assert.equal(templates.calls(), 0);
  assert.equal(templates.parses(), 0);

  for (const provider of ['catalyst', 'deterministic']) {
    const returnedTemplate = fixture([available('gemini'), available(provider)], [{ provider, text: '{"title":"Template response"}' }]);
    assert.deepEqual(await returnedTemplate.run(), { ok: false, reason: 'unavailable' });
    assert.equal(returnedTemplate.calls(), 1);
    assert.equal(returnedTemplate.parses(), 0);
  }

  for (const text of ['', '  \n\t  ']) {
    const empty = fixture([available('gemini')], [{ provider: 'gemini', text }]);
    assert.deepEqual(await empty.run(), { ok: false, reason: 'invalid' });
    assert.equal(empty.calls(), 1);
    assert.equal(empty.parses(), 0);
  }

  const success = fixture([available('local')], [{ provider: 'local', text: '{"title":"A sample article"}' }]);
  assert.deepEqual(await success.run(), { ok: true, data: { title: 'A sample article' } });
  assert.equal(success.calls(), 1);

  const repaired = fixture([available('cloudflare')], [
    { provider: 'cloudflare', text: 'Unformatted text' },
    { provider: 'gemini', text: '{"title":"Sample repair"}' },
  ]);
  assert.deepEqual(await repaired.run(), { ok: true, data: { title: 'Sample repair' } });
  assert.equal(repaired.calls(), 2);
  assert.equal(repaired.parses(), 2);

  const templateRepair = fixture([available('gemini'), available('catalyst')], [
    { provider: 'gemini', text: 'Unformatted text' },
    { provider: 'catalyst', text: '{"title":"Template response"}' },
  ]);
  assert.deepEqual(await templateRepair.run(), { ok: false, reason: 'invalid' });
  assert.equal(templateRepair.calls(), 2);
  assert.equal(templateRepair.parses(), 1);

  const emptyRepair = fixture([available('cloudflare')], [
    { provider: 'cloudflare', text: 'Unformatted text' },
    { provider: 'cloudflare', text: ' \t\n ' },
  ]);
  assert.deepEqual(await emptyRepair.run(), { ok: false, reason: 'invalid' });
  assert.equal(emptyRepair.calls(), 2);
  assert.equal(emptyRepair.parses(), 1);

  const notConfigured = fixture([{ provider: 'local', state: 'COMING_SOON' }, available('catalyst')], []);
  assert.deepEqual(await notConfigured.run(), { ok: false, reason: 'unavailable' });
  assert.equal(notConfigured.calls(), 0);

  let failedProbeGenerations = 0;
  const failed = await generateEditorialJson({
    getCapabilities: async () => { throw new Error('Synthetic capability error'); },
    generateText: async () => { failedProbeGenerations++; throw new Error('Must not generate'); },
  }, 'Example article', 'Example instruction', () => null);
  assert.deepEqual(failed, { ok: false, reason: 'failed' });
  assert.equal(failedProbeGenerations, 0);

  const failedInference = fixture([available('gemini')], []);
  assert.deepEqual(await failedInference.run(), { ok: false, reason: 'failed' });
  assert.equal(failedInference.calls(), 1);
  assert.equal(failedInference.parses(), 0);

  console.log('PASS: editorial provider policy, template exclusion, eligible generation, repair, unavailable, invalid and operational failures (no I/O)');
}
void run().catch((error) => { console.error(error); process.exitCode = 1; });

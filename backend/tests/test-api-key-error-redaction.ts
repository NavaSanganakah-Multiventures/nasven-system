/** Regression coverage for redacted API-key management failures. */
import assert from 'node:assert/strict';
import { Hono } from 'hono';
import { ApiKeysController } from '../services/core-api/src/modules/integrations/api-keys.controller';
import { ApiKeysService } from '../services/core-api/src/modules/integrations/api-keys.service';

async function run(): Promise<void> {
const app = new Hono();
app.use('*', async (c, next) => { c.set('orgId' as never, 'test-org' as never); await next(); });
app.get('/keys', ApiKeysController.listKeys);
app.post('/keys', ApiKeysController.createKey);
app.post('/keys/:id/revoke', ApiKeysController.revokeKey);
app.delete('/keys/:id', ApiKeysController.deleteKey);

const original = {
  listKeys: ApiKeysService.listKeys,
  createKey: ApiKeysService.createKey,
  revokeKey: ApiKeysService.revokeKey,
  deleteKey: ApiKeysService.deleteKey,
};
const marker = 'internal-key-database-detail';
ApiKeysService.listKeys = async () => { throw new Error(marker); };
ApiKeysService.createKey = async () => { throw new Error(marker); };
ApiKeysService.revokeKey = async () => { throw new Error(marker); };
ApiKeysService.deleteKey = async () => { throw new Error(marker); };
try {
  const cases = [
    ['/keys', 'GET', 'LIST_FAILED'],
    ['/keys', 'POST', 'CREATION_FAILED'],
    ['/keys/key-id/revoke', 'POST', 'REVOCATION_FAILED'],
    ['/keys/key-id', 'DELETE', 'DELETE_FAILED'],
  ] as const;
  for (const [path, method, code] of cases) {
    const res = await app.request(path, method === 'POST' && path === '/keys'
      ? { method, headers: { 'Content-Type': 'application/json' }, body: '{"name":"Test"}' }
      : { method });
    const text = await res.text();
    assert.equal(res.status, 500);
    assert.equal(JSON.parse(text).error.code, code);
    assert.ok(!text.includes(marker));
  }
  for (const input of ['{', 'null']) {
    const res = await app.request('/keys', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: input });
    assert.equal(res.status, 400);
    assert.equal((await res.json()).error.code, 'INVALID_INPUT');
  }
  console.log('API-key error redaction: 6 passed, 0 failed');
} finally {
  ApiKeysService.listKeys = original.listKeys;
  ApiKeysService.createKey = original.createKey;
  ApiKeysService.revokeKey = original.revokeKey;
  ApiKeysService.deleteKey = original.deleteKey;
}
}

run().catch((error) => { console.error(error); process.exitCode = 1; });

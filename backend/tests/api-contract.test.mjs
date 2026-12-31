import test from 'node:test';
import assert from 'node:assert/strict';
import { check } from '../scripts/ci/api-contract.mjs';

const v1 = ['GET /api/v1/items'];
const v2 = [...v1, 'GET /api/v2/items'];
const source = ['backend/services/core-api/src/index.ts'];
const files = [...source, 'backend/docs/items.md', 'backend/tests/items.ts'];
const complete = [...files, 'backend/docs/api-versioning.md'];
const compatible = 'API compatibility: compatible';
const internal = 'API compatibility: internal\nInternal rationale: logging';
const breaking = 'API compatibility: breaking\nMigration guide: docs\nConsumer notice: email\nSunset plan: staged\nRollback: revert';

for (const [name, routes, changed, body, valid] of [
  ['unrelated PR', v1, [], '', true],
  ['removed v1', v2.slice(1), complete, breaking, false],
  ['unversioned', [...v1, 'GET /items'], files, compatible, false],
  ['missing classification', v1, files, '', false],
  ['missing docs', v1, [source[0], files[2]], compatible, false],
  ['missing tests', v1, files.slice(0, 2), compatible, false],
  ['additive', [...v1, 'POST /api/v1/items'], files, compatible, true],
  ['internal', v1, source, internal, true],
  ['internal adds route', v2, source, internal, false],
  ['breaking without major', v1, complete, breaking, false],
  ['missing lifecycle', v2, files, breaking, false],
  ['missing plan', v2, complete, 'API compatibility: breaking', false],
  ['parallel major', v2, complete, breaking, true],
]) {
  test(name, () => assert.equal(check(v1, routes, changed, body).length === 0, valid));
}
test('deleted docs do not count', () => assert.ok(check(v1, v1, files, compatible, source).length));

const sdk = ['index.ts', 'README.md', 'index.test.ts'].map(name => 'frontend/packages/sdk/' + name);
for (const [name, changed, body, valid] of [
  ['review bot heading', files, '## **User description**\r\n' + compatible, true],
  ['wrapped example', files, '## **User description**\n~~~\n' + compatible, false],
  ['HTML comment', files, '<!--\n' + compatible + '\n-->', false],
  ['fenced example', files, '~~~\n' + compatible + '\n~~~', false],
  ['indented example', files, '    ' + compatible, false],
  ['quoted example', files, '> ' + compatible, false],
  ['duplicate fields', files, compatible + '\n' + compatible, false],
  ['example after header', files, compatible + '\r\n\r\n~~~\n' + internal, true],
  ['hidden rationale', source, 'API compatibility: internal\n<!--\nInternal rationale: logging\n-->', false],
  ['docs without reason', [files[1]], '', false],
  ['docs correction', [files[1]], internal, true],
  ['SDK evidence', sdk, compatible, true],
  ['SDK missing test', sdk.slice(0, 2), compatible, false],
  ['SDK cannot mask core change', [...source, ...sdk], compatible, false],
]) {
  test(name, () => assert.equal(check(v1, v1, changed, body).length === 0, valid));
}

test('preserve unversioned baseline aliases', () => {
  assert.ok(check([...v1, 'GET /legacy'], v1, source, internal).length);
});
test('review wrapper may include blank lines but not prose', () => {
  const prefix = '## **User description**\r\n\r\n';
  assert.deepEqual(check(v1, v1, files, prefix + compatible), []);
  assert.ok(check(v1, v1, files, prefix + 'Example\n' + compatible).length);
});
test('SDK evidence cannot mask a new Core route', () => {
  assert.ok(check(v1, [...v1, 'POST /api/v1/items'], [...source, ...sdk], compatible).length);
});

test('classification must be first and internal rationale immediately next', () => {
  assert.ok(check(v1, v1, files, 'Rollback: revert\n' + compatible).length);
  assert.ok(check(v1, v1, source, 'API compatibility: internal\nRollback: revert\nInternal rationale: logging').length);
  assert.deepEqual(check(v1, v1, source, internal), []);
});

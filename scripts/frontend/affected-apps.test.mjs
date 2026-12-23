import test from 'node:test';
import assert from 'node:assert/strict';
import { selectApps, changedPaths } from './affected-apps.mjs';

const apps = ['a', 'acharypdt-site', 'b'];
test('shared changes fan out to all consumers, preserving the Vite split', () => {
  const paths = ['frontend/packages/ui/tokens.css'];
  assert.deepEqual(selectApps(apps, paths), ['a', 'b']);
  assert.deepEqual(selectApps(apps, paths, true), apps);
  assert.deepEqual(selectApps(apps, ['frontend/cloudflare/open-next.config.ts'], true), ['a', 'b']);
});
test('multiple apps, duplicate paths, retired and unrelated folders', () => {
  assert.deepEqual(selectApps(apps, ['frontend/apps/a/x', 'frontend/apps/a/y',
    'frontend/apps/b/a', 'frontend/apps/retired/z']), ['a', 'b']);
  assert.deepEqual(selectApps(apps, ['frontend/apps/abc/y', 'backend/a']), []);
});
test('published backend Markdown changes deploy only the docs Worker', () => {
  assert.deepEqual(selectApps(['account', 'docs', 'nasven-site'], ['backend/docs/auth.md']), ['docs']);
  assert.deepEqual(selectApps(['account', 'docs'], ['backend/docs/archive.json']), []);
});
test('reject malformed ranges and handle first push', () => {
  assert.throws(() => changedPaths('--help', 'b', true));
  assert.deepEqual(selectApps(apps, changedPaths('0'.repeat(40), 'a'.repeat(40), false)), ['a', 'b']);
});

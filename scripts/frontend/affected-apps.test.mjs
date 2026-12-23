import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { selectApps, changedPaths, discoverApps } from './affected-apps.mjs';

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
test('real git range selects changed Markdown without a trailing empty path', () => {
  const dir = mkdtempSync(join(tmpdir(), 'nasven-affected-'));
  const previous = process.cwd();
  const git = (...args) => execFileSync('git', args, { cwd: dir, encoding: 'utf8' }).trim();
  try {
    git('init', '-q');
    writeFileSync(join(dir, 'README.md'), 'base\n');
    git('add', '.');
    git('-c', 'user.name=Test', '-c', 'user.email=test@example.com', 'commit', '-qm', 'base');
    const base = git('rev-parse', 'HEAD');
    mkdirSync(join(dir, 'backend/docs'), { recursive: true });
    writeFileSync(join(dir, 'backend/docs/auth.md'), '# Auth\n');
    git('add', '.');
    git('-c', 'user.name=Test', '-c', 'user.email=test@example.com', 'commit', '-qm', 'docs');
    process.chdir(dir);
    assert.deepEqual(changedPaths(base, git('rev-parse', 'HEAD'), false), ['backend/docs/auth.md']);
  } finally {
    process.chdir(previous);
    rmSync(dir, { recursive: true, force: true });
  }
});
test('static-export Next apps are excluded from deploy but included in checks', () => {
  const dir = mkdtempSync(join(tmpdir(), 'nasven-apps-'));
  try {
    for (const app of ['dynamic', 'static']) {
      mkdirSync(join(dir, app));
      writeFileSync(join(dir, app, 'package.json'), '{}');
    }
    writeFileSync(join(dir, 'static', 'next.config.ts'), "export default { output: 'export' };\n");
    assert.deepEqual(discoverApps(dir), ['dynamic']);
    assert.deepEqual(discoverApps(dir, true), ['dynamic', 'static']);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

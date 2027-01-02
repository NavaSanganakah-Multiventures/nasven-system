/**
 * Regression test for the backend deploy-workflow allowlist (Rule 05 §4.6).
 * Runs the real guard against throwaway repos and checks the exit code.
 *
 *   npx tsx backend/tests/test-frontend-topology-guard.ts
 */
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const GUARD = path.resolve(process.cwd(), 'backend/scripts/ci/check-frontend-topology.ts');

function runGuard(workflows: Record<string, string>): { code: number; out: string } {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'topology-'));
  try {
    const wf = path.join(dir, '.github/workflows');
    fs.mkdirSync(wf, { recursive: true });
    for (const [name, body] of Object.entries(workflows)) fs.writeFileSync(path.join(wf, name), body);
    const r = spawnSync('npx', ['tsx', GUARD, dir], { cwd: process.cwd(), encoding: 'utf8' });
    return { code: r.status ?? -1, out: `${r.stdout}${r.stderr}` };
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
}

const DEPLOY = 'jobs:\n  d:\n    steps:\n      - run: gcloud run deploy svc --image img\n';
const cases: Array<[string, Record<string, string>, boolean, RegExp?]> = [
  ['core workflow allowed', { 'deploy-core-cloud-run.yml': DEPLOY }, false],
  ['heavy worker workflow allowed', { 'deploy-heavy-worker-cloud-run.yml': DEPLOY }, false],
  ['both named workflows together allowed', { 'deploy-core-cloud-run.yml': DEPLOY, 'deploy-heavy-worker-cloud-run.yml': DEPLOY }, false],
  ['unknown cloud-run name fails', { 'deploy-rogue-cloud-run.yml': DEPLOY }, true, /Unreviewed Cloud Run/],
  ['cloud-run name not on list fails even when empty', { 'deploy-jobs-cloud-run.yml': 'on: push\n' }, true, /Unreviewed Cloud Run/],
  ['Cloud Run deploy hidden in a neutral name fails', { 'release.yml': DEPLOY }, true, /content match/],
  ['Cloud Run deploy action in a neutral name fails', { 'release.yml': 'steps:\n  - uses: google-github-actions/deploy-cloudrun@v2\n' }, true, /content match/],
  ['commented deploy command is ignored', { 'notes.yml': '# gcloud run deploy svc\non: push\n' }, false],
  ['read-only gcloud run describe is not a deploy', { 'check.yml': 'steps:\n  - run: gcloud run services describe svc\n' }, false],
  ['legacy backend worker workflow fails', { 'deploy-worker.yml': 'on: push\n' }, true, /Backend Worker deploy/],
  ['Pages deploy still fails', { 'pages.yml': 'steps:\n  - run: wrangler pages deploy out\n' }, true, /Pages deploy/],
];

let failed = 0;
for (const [label, files, expectFail, pattern] of cases) {
  const { code, out } = runGuard(files);
  try {
    assert.equal(code !== 0, expectFail, `${label}: exit ${code}\n${out}`);
    if (pattern) assert.match(out, pattern, `${label}: message`);
    console.log(`[PASS] ${label}`);
  } catch (e) {
    failed += 1;
    console.log(`[FAIL] ${(e as Error).message}`);
  }
}
if (failed > 0) {
  console.log(`${failed} case(s) failed`);
  process.exit(1);
}
console.log(`All ${cases.length} topology guard cases passed`);

/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * CI Topology Guard: frontends on Cloudflare Workers only; backend on VPS only.
 *
 * Rule 05 §4 (topology law) + Samvidhan §1:
 *  - every app in frontend/apps deploys as a Cloudflare Worker (OpenNext for
 *    Next.js apps, static-assets Worker for Vite/static apps) — Cloudflare
 *    Pages is banned for this repo (no `pages deploy`, no *.pages.dev);
 *  - Next.js apps must not use static-export output: the push-deploy matrix
 *    cannot package it, which silently removes the app from automatic
 *    deploys (this actually happened to navasanganakah-site);
 *  - every app must have an automatic deploy path on merge (matrix or a
 *    dedicated static-assets workflow);
 *  - Cloud Run deploy workflows are an exact allowlist (fail-closed, see
 *    frontend-topology-policy.ts and Rule 05 §4.6): deploy-core-cloud-run.yml
 *    (Core API) and deploy-heavy-worker-cloud-run.yml (heavy worker). Any
 *    other workflow that deploys to Cloud Run, by name or by content, and
 *    any backend-Worker deploy workflow, fails CI.
 *
 * Usage:
 *   npx tsx backend/scripts/ci/check-frontend-topology.ts [repo-root]
 */

import fs from 'node:fs';
import path from 'node:path';
import { policySelfTest, reviewWorkflow } from './frontend-topology-policy';

/** Optional first argument: repository root to check (used by the regression test). */
const ROOT = process.argv[2] ? path.resolve(process.argv[2]) : process.cwd();
const WORKFLOWS_DIR = path.resolve(ROOT, '.github/workflows');
const APPS_DIR = path.resolve(ROOT, 'frontend/apps');

/** Apps deployed as static-assets Workers via a dedicated workflow (Rule 05 §4). */
const STATIC_WORKER_APPS = new Set(['acharypdt-site']);

interface Violation {
  file: string;
  line: number;
  text: string;
}

const violations: Violation[] = [];

function fail(file: string, line: number, text: string): void {
  violations.push({ file, line, text });
}

/** Non-comment lines only: comments may legitimately name the banned things while explaining the ban. */
function codeLines(file: string): Array<{ line: number; text: string }> {
  return fs
    .readFileSync(file, 'utf8')
    .split('\n')
    .map((text, i) => ({ line: i + 1, text }))
    .filter(({ text }) => !text.trimStart().startsWith('#'));
}

const workflowFiles = fs.existsSync(WORKFLOWS_DIR)
  ? fs.readdirSync(WORKFLOWS_DIR).filter((f) => /\.(yml|yaml)$/.test(f)).map((f) => path.join(WORKFLOWS_DIR, f))
  : [];

// 1. No Cloudflare Pages deploys anywhere in CI.
const PAGES_PATTERNS = [/\bpages\s+deploy\b/, /pages\/projects\//, /\.pages\.dev\b/];
for (const file of workflowFiles) {
  const rel = path.relative(ROOT, file);
  for (const { line, text } of codeLines(file)) {
    if (PAGES_PATTERNS.some((p) => p.test(text))) {
      fail(rel, line, `Pages deploy detected (banned — Workers only, Rule 05 §4): ${text.trim()}`);
    }
  }
}

// 2. Backend deploy workflows: exact allowlist, fail-closed (Rule 05 §4.6).
for (const broken of policySelfTest()) {
  fail('backend/scripts/ci/frontend-topology-policy.ts', 0, `Policy self-test failed: ${broken}`);
}
for (const file of workflowFiles) {
  const message = reviewWorkflow(
    path.basename(file),
    codeLines(file).map((l) => l.text).join('\n')
  );
  if (message) fail(path.relative(ROOT, file), 0, message);
}

// 3. Every frontend app: no static-export Next config, and an automatic
//    deploy path (push matrix for Next apps, dedicated workflow for
//    registered static-assets apps).
if (fs.existsSync(APPS_DIR)) {
  const workflowText = workflowFiles.map((f) => fs.readFileSync(f, 'utf8')).join('\n');
  const apps = fs
    .readdirSync(APPS_DIR, { withFileTypes: true })
    .filter((d) => d.isDirectory())
    .map((d) => d.name)
    .filter((app) => fs.existsSync(path.join(APPS_DIR, app, 'package.json')));

  for (const app of apps) {
    const appDir = path.join(APPS_DIR, app);
    const configs = fs.readdirSync(appDir).filter((f) => /^next\.config\./.test(f));
    let exported = false;
    for (const cfg of configs) {
      for (const { line, text } of codeLines(path.join(appDir, cfg))) {
        if (/output\s*:\s*['"]export['"]/.test(text)) {
          exported = true;
          fail(
            path.relative(ROOT, path.join(appDir, cfg)),
            line,
            `Static-export output is banned (app falls out of the Worker deploy matrix): ${text.trim()}`
          );
        }
      }
    }

    if (STATIC_WORKER_APPS.has(app)) {
      if (!workflowText.includes(`frontend/apps/${app}`)) {
        fail(
          path.relative(ROOT, appDir),
          0,
          `Static-assets app has no dedicated deploy workflow referencing frontend/apps/${app}`
        );
      }
    } else if (configs.length === 0) {
      fail(
        path.relative(ROOT, appDir),
        0,
        'App has no Next.js config and is not a registered static-assets app — register it in check-frontend-topology.ts STATIC_WORKER_APPS with a dedicated deploy workflow'
      );
    } else if (exported) {
      fail(
        path.relative(ROOT, appDir),
        0,
        'App uses static-export output, so the push-deploy matrix will never deploy it'
      );
    }
  }
}

if (violations.length > 0) {
  console.log('--- NASVEN CI: FRONTEND TOPOLOGY GUARD ---');
  console.log(`Detected ${violations.length} topology violation(s) (Rule 05 §4):\n`);
  for (const v of violations) {
    console.log(`[FAIL] ${v.file}:${v.line} ${v.text}`);
  }
  console.log('\nFix: frontends deploy as Cloudflare Workers only (OpenNext or static-assets);');
  console.log('the Core API deploys only via deploy-core-cloud-run.yml. See rules/05-deployment.md §4.');
  process.exit(1);
}

console.log('[PASS] Frontend topology intact — Workers-only frontends, Cloud Run Core API (Rule 05 §4).');

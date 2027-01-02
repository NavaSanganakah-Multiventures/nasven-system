/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * CI Rule 18 Validator: Runtime Purity Guard
 *
 * Rule 18 §3 says runtime-specific APIs may appear ONLY in the adapter folder,
 * the two entry files and core/config/env.ts. Everything else must go through
 * an adapter, so the same code can run on Cloudflare Workers and on our own VPS
 * without edits.
 *
 * Existing violations are grandfathered in runtime-purity-baseline.json so this
 * gate can land without a giant refactor. The baseline may only shrink: a file
 * that fixes its violations must have its baseline entry removed, and no new
 * violation may be added.
 *
 * Usage:
 *   npx tsx backend/scripts/ci/check-runtime-purity.ts
 *   npx tsx backend/scripts/ci/check-runtime-purity.ts --write-baseline
 */

import fs from 'node:fs';
import path from 'node:path';

interface Rule {
  id: string;
  label: string;
  test: RegExp;
}

interface Violation {
  file: string;
  line: number;
  rule: string;
  text: string;
}

const SRC_DIR = path.resolve(process.cwd(), 'backend/services/core-api/src');
const BASELINE_PATH = path.resolve(
  process.cwd(),
  'backend/scripts/ci/runtime-purity-baseline.json'
);

/** Files/directories allowed to touch runtime-specific APIs (Rule 18 §2). */
const ALLOWED_PREFIXES = [
  'core/adapters/',
  'core/config/env.ts',
  'core/config/env.integrations.ts',
  'core/config/env.jobs.ts',
  'core/config/env.r2.ts',
  'core/config/env.scheduler.ts',
  'core/runtime/',
  'worker.ts',
  'server.ts',
];

const RULES: Rule[] = [
  { id: 'fs', label: 'node:fs (virtual on Workers, never durable)', test: /\bnode:fs\b|from ['"]fs['"]|require\(['"]fs['"]\)/ },
  { id: 'child_process', label: 'node:child_process', test: /\bchild_process\b/ },
  { id: 'nodemailer', label: 'nodemailer (SMTP is not portable)', test: /\bnodemailer\b/ },
  { id: 'pg', label: 'pg driver (adapter owns the driver)', test: /from ['"]pg['"]|require\(['"]pg['"]\)/ },
  { id: 'setInterval', label: 'setInterval (scheduler adapter owns time)', test: /\bsetInterval\s*\(/ },
  { id: 'process_env', label: 'process.env (read via core/config/env.ts)', test: /\bprocess\.env\b/ },
];

function walk(dir: string): string[] {
  const out: string[] = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...walk(full));
    else if (entry.isFile() && entry.name.endsWith('.ts') && !entry.name.endsWith('.d.ts')) {
      out.push(full);
    }
  }
  return out;
}

function isAllowed(relPath: string): boolean {
  return ALLOWED_PREFIXES.some((p) => relPath === p || relPath.startsWith(p));
}

function collect(): Violation[] {
  if (!fs.existsSync(SRC_DIR)) {
    console.error(`[RULE-18] Source directory not found: ${SRC_DIR}`);
    process.exit(1);
  }

  const violations: Violation[] = [];
  for (const abs of walk(SRC_DIR)) {
    const rel = path.relative(SRC_DIR, abs).split(path.sep).join('/');
    if (isAllowed(rel)) continue;

    const lines = fs.readFileSync(abs, 'utf-8').split('\n');
    lines.forEach((text, i) => {
      // Skip pure comment lines: a doc comment that mentions process.env is
      // documentation, not a violation. Block-comment interiors are skipped by
      // the leading-asterisk test.
      const trimmed = text.trim();
      if (trimmed.startsWith('*') || trimmed.startsWith('//') || trimmed.startsWith('/*')) {
        return;
      }
      for (const rule of RULES) {
        if (rule.test.test(text)) {
          violations.push({ file: rel, line: i + 1, rule: rule.id, text: trimmed.slice(0, 120) });
        }
      }
    });
  }
  return violations;
}

/** Counts per file+rule, so line shifts do not break the baseline. */
function tally(violations: Violation[]): Record<string, number> {
  const counts: Record<string, number> = {};
  for (const v of violations) {
    const key = `${v.file}::${v.rule}`;
    counts[key] = (counts[key] ?? 0) + 1;
  }
  return counts;
}

function readBaseline(): Record<string, number> {
  if (!fs.existsSync(BASELINE_PATH)) return {};
  return JSON.parse(fs.readFileSync(BASELINE_PATH, 'utf-8')) as Record<string, number>;
}

function main(): void {
  const violations = collect();
  const current = tally(violations);
  const writeBaseline = process.argv.includes('--write-baseline');

  if (writeBaseline) {
    const sorted: Record<string, number> = {};
    for (const key of Object.keys(current).sort()) sorted[key] = current[key];
    fs.writeFileSync(BASELINE_PATH, JSON.stringify(sorted, null, 2) + '\n');
    console.log(`[RULE-18] Baseline written: ${Object.keys(sorted).length} entries`);
    return;
  }

  const baseline = readBaseline();
  const failures: string[] = [];
  const fixed: string[] = [];

  for (const [key, count] of Object.entries(current)) {
    const allowed = baseline[key] ?? 0;
    if (count > allowed) {
      failures.push(`${key}: ${count} violation(s), baseline allows ${allowed}`);
    }
  }
  for (const [key, allowed] of Object.entries(baseline)) {
    const count = current[key] ?? 0;
    if (count < allowed) fixed.push(`${key}: ${allowed} -> ${count} (remove from baseline)`);
  }

  console.log('================================================================');
  console.log('--- NASVEN CI: RULE 18 RUNTIME PURITY GUARD ---');
  console.log(`--- Grandfathered entries: ${Object.keys(baseline).length} ---`);
  console.log('================================================================\n');

  if (fixed.length) {
    console.log('[RULE-18] Fixed since baseline — shrink the baseline file:');
    fixed.forEach((f) => console.log(`  ~ ${f}`));
    console.log('');
  }

  if (failures.length) {
    console.error('[RULE-18] FAIL — new runtime-specific code outside core/adapters/:');
    for (const f of failures) {
      const [key] = f.split(':');
      const [file, rule] = key.split('::');
      console.error(`  x ${file}  [${rule}]  ${f.split(': ')[1]}`);
      violations
        .filter((v) => v.file === file && v.rule === rule)
        .slice(0, 3)
        .forEach((v) => console.error(`      line ${v.line}: ${v.text}`));
    }
    console.error(
      '\nFix: move the call behind an adapter in core/adapters/, or use core/config/env.ts for process.env.'
    );
    process.exit(1);
  }

  console.log('[RULE-18] PASS — no new runtime-specific code outside core/adapters/.');
}

main();

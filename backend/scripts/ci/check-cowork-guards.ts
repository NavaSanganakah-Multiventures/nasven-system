/**
 * NASVEN CI: Cowork product-separation & design-contract guards.
 *
 * Cowork is its own app on its own domain (cowork.nasven.com). It must never
 * depend on astrology code, copy or endpoints, and UI work must follow
 * frontend/DESIGN.md. Legacy `astrology_nasa_*` storage keys are write-once
 * cleanup targets in lib/api-client.ts and are the only allowed occurrence.
 */

import fs from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const COWORK = path.join(ROOT, 'frontend/apps/cowork');
const SCAN_DIRS = ['app', 'components', 'lib'].map((d) => path.join(COWORK, d));
const LANGGRAPH_COWORK = path.join(ROOT, 'backend/services/heavy-worker/langgraph_cowork');
const SKIP_DIRS = new Set(['node_modules', '.next', '.venv', '__pycache__', '.langgraph_api']);

const FORBIDDEN: Array<{ name: string; re: RegExp }> = [
  { name: 'astrology endpoint', re: /\/api\/v1\/astrology|\/astrology\/|\bastroCall\b|\bastroFetch\b/ },
  { name: 'astrology dependency', re: /@nasven\/astrology/ },
  { name: 'astrology copy', re: /ज्योतिष|कुंडली|पंचांग|नक्षत्र|मुहूर्त|षड्बल/ },
  { name: 'astrology identifier', re: /\bastrolog(y|ical)\b/i },
  { name: 'astro profile route', re: /astroCall\s*\(\s*['"]\/profile['"]/ },
];

function walk(dir: string, extRe = /\.(ts|tsx|css)$/): string[] {
  if (!fs.existsSync(dir)) return [];
  const out: string[] = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (SKIP_DIRS.has(entry.name)) continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...walk(full, extRe));
    else if (extRe.test(entry.name) && entry.name !== '.gitkeep') out.push(full);
  }
  return out;
}

let failures = 0;
const pass = (msg: string) => console.log(`[PASS] ${msg}`);
const fail = (msg: string) => {
  failures += 1;
  console.log(`[FAIL] ${msg}`);
};

// 1. Design contract exists.
if (fs.existsSync(path.join(ROOT, 'frontend/DESIGN.md'))) {
  pass('frontend/DESIGN.md present');
} else {
  fail('frontend/DESIGN.md missing');
}

// 2. Cowork-owned profile endpoint (never borrow another product's profile).
const authLib = path.join(COWORK, 'lib/auth.ts');
const authSrc = fs.existsSync(authLib) ? fs.readFileSync(authLib, 'utf-8') : '';
if (/\/cowork\/me/.test(authSrc)) pass('lib/auth.ts reads /cowork/me');
else fail('lib/auth.ts must read the cowork-owned /cowork/me endpoint');

// 3. No astrology code, copy or endpoints inside cowork (frontend + LangGraph service).
function scanTree(dir: string, extRe: RegExp) {
  for (const file of walk(dir, extRe)) {
    const rel = path.relative(ROOT, file).replace(/\\/g, '/');
    const lines = fs.readFileSync(file, 'utf-8').split(/\r?\n/);
    lines.forEach((line, i) => {
      const allowedLegacyKey =
        rel.endsWith('lib/api-client.ts') && /LEGACY_[A-Z_]+_KEY\s*=\s*'astrology_nasa_/.test(line);
      if (allowedLegacyKey) return;
      for (const rule of FORBIDDEN) {
        if (rule.re.test(line)) fail(`${rel}:${i + 1} ${rule.name}: ${line.trim().slice(0, 90)}`);
      }
    });
  }
}
for (const dir of SCAN_DIRS) scanTree(dir, /\.(ts|tsx|css)$/);
scanTree(LANGGRAPH_COWORK, /\.(py|md|txt)$/);

// 4. Cowork package must not pull the astrology app as a dependency.
const pkg = JSON.parse(fs.readFileSync(path.join(COWORK, 'package.json'), 'utf-8')) as {
  dependencies?: Record<string, string>;
  devDependencies?: Record<string, string>;
};
const deps = { ...(pkg.dependencies ?? {}), ...(pkg.devDependencies ?? {}) };
if (Object.keys(deps).some((d) => d.includes('astrology'))) fail('cowork package.json depends on astrology');
else pass('cowork package.json has no astrology dependency');

if (failures > 0) {
  console.log(`\nCowork guards: ${failures} failed`);
  process.exit(1);
}
console.log('\nCowork guards: all passed');

/**
 * NASVEN CI: UI design-system guards (Rule 25).
 *
 * Enforces the sovereign design architecture contract:
 *  - DESIGN_ARCHITECTURE.md + rules/25-ui-design-system.md exist and cross-link;
 *  - SAMVIDHAN indexes Rule 25;
 *  - frontend/packages/ui is the single source of truth (tokens.css + ui.css +
 *    3 shells + primitives) and its sources use tokens only (no raw hex);
 *  - AGENTS.md and GEMINI.md carry the Mandatory Frontend Execution Protocol;
 *  - Playwright MCP config (.mcp.json) exists for visual verification;
 *  - the docs portal app exists (Fumadocs, backend/docs source).
 *
 * Legacy apps are NOT failed for their pre-migration palettes; migration is
 * per-app PRs (DESIGN_ARCHITECTURE.md §6). This guard locks the SSOT in place.
 */

import fs from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
let failures = 0;
const pass = (msg: string) => console.log(`[PASS] ${msg}`);
const fail = (msg: string) => {
  failures += 1;
  console.log(`[FAIL] ${msg}`);
};
const read = (rel: string): string | null => {
  const full = path.join(ROOT, rel);
  return fs.existsSync(full) ? fs.readFileSync(full, 'utf-8') : null;
};
const HEX_RE = /#[0-9a-fA-F]{3,8}\b/;

// 1. Architecture + constitutional rule exist and cross-reference.
const arch = read('DESIGN_ARCHITECTURE.md');
if (arch && arch.includes('Sovereign Portal Shell') && arch.includes('Karya-Kshetra') && arch.includes('Shastra')) {
  pass('DESIGN_ARCHITECTURE.md present with all three shells');
} else {
  fail('DESIGN_ARCHITECTURE.md missing or shells incomplete');
}
const rule25 = read('rules/25-ui-design-system.md');
if (rule25 && rule25.includes('@nasven/ui')) pass('rules/25-ui-design-system.md present');
else fail('rules/25-ui-design-system.md missing');
const samvidhan = read('rules/00-SAMVIDHAN.md');
if (samvidhan && samvidhan.includes('25-ui-design-system.md')) pass('SAMVIDHAN indexes Rule 25');
else fail('rules/00-SAMVIDHAN.md must index 25-ui-design-system.md');
if (read('frontend/DESIGN.md')) pass('frontend/DESIGN.md present');
else fail('frontend/DESIGN.md missing');

// 2. @nasven/ui SSOT completeness + token-only sources.
const uiPkg = path.join(ROOT, 'frontend/packages/ui');
const requiredFiles = [
  'package.json',
  'tokens.css',
  'ui.css',
  'src/index.ts',
  'src/shells/SovereignPortalShell.tsx',
  'src/shells/KaryaKshetraShell.tsx',
  'src/shells/DocsPortalShell.tsx',
  'src/primitives/Button.tsx',
  'src/primitives/Card.tsx',
  'src/primitives/StatusBadge.tsx',
  'src/primitives/Field.tsx',
  'src/primitives/DataTable.tsx',
];
for (const rel of requiredFiles) {
  if (fs.existsSync(path.join(uiPkg, rel))) pass(`@nasven/ui/${rel}`);
  else fail(`@nasven/ui/${rel} missing`);
}
const tokens = read('frontend/packages/ui/tokens.css') ?? '';
for (const token of ['--background', '--surface', '--line', '--foreground', '--muted', '--accent', '--font-sans', '.dark']) {
  if (tokens.includes(token)) pass(`tokens.css defines ${token}`);
  else fail(`tokens.css missing ${token}`);
}
const indexSrc = read('frontend/packages/ui/src/index.ts') ?? '';
for (const name of ['SovereignPortalShell', 'KaryaKshetraShell', 'DocsPortalShell', 'Button', 'Card', 'StatusBadge', 'DataTable']) {
  if (indexSrc.includes(name)) pass(`index.ts exports ${name}`);
  else fail(`index.ts must export ${name}`);
}
function walk(dir: string): string[] {
  if (!fs.existsSync(dir)) return [];
  const out: string[] = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...walk(full));
    else if (/\.(ts|tsx|css)$/.test(entry.name)) out.push(full);
  }
  return out;
}
for (const file of [...walk(path.join(uiPkg, 'src')), path.join(uiPkg, 'ui.css')]) {
  const rel = path.relative(ROOT, file).replace(/\\/g, '/');
  fs.readFileSync(file, 'utf-8')
    .split(/\r?\n/)
    .forEach((line, i) => {
      if (HEX_RE.test(line)) fail(`${rel}:${i + 1} raw hex outside tokens.css: ${line.trim().slice(0, 80)}`);
    });
}
pass('raw-hex scan done for @nasven/ui sources (tokens.css is the only hex home)');

// Docs app sources follow the same token-only law (Rule 25 §6).
const docsScanFiles = [
  ...walk(path.join(ROOT, 'frontend/apps/docs/app')),
  ...walk(path.join(ROOT, 'frontend/apps/docs/lib')),
  path.join(ROOT, 'frontend/apps/docs/mdx-components.tsx'),
].filter((f) => fs.existsSync(f));
for (const file of docsScanFiles) {
  const rel = path.relative(ROOT, file).replace(/\\/g, '/');
  fs.readFileSync(file, 'utf-8')
    .split(/\r?\n/)
    .forEach((line, i) => {
      if (HEX_RE.test(line)) fail(`${rel}:${i + 1} raw hex in docs app (map tokens instead): ${line.trim().slice(0, 80)}`);
    });
}
pass(`raw-hex scan done for docs app sources (${docsScanFiles.length} files)`);

// 3. Agent protocol + visual-verification config.
const agents = read('AGENTS.md') ?? '';
if (agents.includes('Mandatory Frontend Execution Protocol')) pass('AGENTS.md carries Mandatory Frontend Execution Protocol');
else fail('AGENTS.md must carry the Mandatory Frontend Execution Protocol (Rule 25 §4)');
const gemini = read('GEMINI.md') ?? '';
if (gemini.includes('Mandatory Frontend Execution Protocol')) pass('GEMINI.md carries Mandatory Frontend Execution Protocol');
else fail('GEMINI.md must carry the Mandatory Frontend Execution Protocol (Rule 25 §4)');
const mcp = read('.mcp.json') ?? '';
if (mcp.includes('@playwright/mcp')) pass('.mcp.json registers Playwright MCP');
else fail('.mcp.json must register @playwright/mcp for visual verification');

// 4. Docs portal app (Shell C).
const docsPkg = read('frontend/apps/docs/package.json');
if (!docsPkg) {
  fail('frontend/apps/docs/package.json missing (Shell C docs portal)');
} else {
  let parsed: { dependencies?: Record<string, string>; devDependencies?: Record<string, string> } = {};
  try {
    parsed = JSON.parse(docsPkg);
  } catch {
    fail('frontend/apps/docs/package.json is not valid JSON');
  }
  const deps = { ...(parsed.dependencies ?? {}), ...(parsed.devDependencies ?? {}) };
  if (deps['fumadocs-core'] && deps['fumadocs-ui']) pass('docs app uses Fumadocs (fumadocs-core + fumadocs-ui)');
  else fail('docs app must depend on fumadocs-core and fumadocs-ui');
  const nextConfig = ['next.config.ts', 'next.config.mjs', 'next.config.js']
    .map((f) => read(path.join('frontend/apps/docs', f)))
    .find(Boolean);
  if (nextConfig && !/output\s*:\s*['"]export['"]/.test(nextConfig)) pass('docs app has non-static-export next.config (Worker-deployable)');
  else fail('docs app needs next.config without static-export output (Rule 05 §4)');
}

if (failures > 0) {
  console.log(`\nUI guards: ${failures} failed`);
  process.exit(1);
}
console.log('\nUI guards: all passed');

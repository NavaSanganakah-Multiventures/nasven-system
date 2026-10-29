/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * CI Rule 12 Validator: File Line Count Limit Guard
 * Strictly enforces that no single TypeScript file in services/core-api/src exceeds 250 lines.
 */

import fs from 'node:fs';
import path from 'node:path';

const MAX_LINES_PER_FILE = 250;
const WARNING_THRESHOLD = 220;
const candidateDirs = [
  path.resolve(process.cwd(), 'backend/services/core-api/src'),
  path.resolve(process.cwd(), 'services/core-api/src'),
  path.resolve(__dirname, '../../services/core-api/src')
];
const TARGET_DIR = candidateDirs.find((d) => fs.existsSync(d)) || candidateDirs[0];

interface FileCheckResult {
  filePath: string;
  relativePath: string;
  lineCount: number;
  status: 'PASS' | 'WARN' | 'FAIL';
}

function scanFiles(dir: string): string[] {
  const results: string[] = [];
  const entries = fs.readdirSync(dir, { withFileTypes: true });

  for (const entry of entries) {
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...scanFiles(fullPath));
    } else if (entry.isFile() && entry.name.endsWith('.ts') && !entry.name.endsWith('.d.ts')) {
      results.push(fullPath);
    }
  }

  return results;
}

export function checkFileLimits(): boolean {
  console.log('================================================================');
  console.log('--- NASVEN CI: RULE 12 MODULARITY & LINE-LIMIT GUARD ---');
  console.log(`--- Maximum Allowed Lines per File: ${MAX_LINES_PER_FILE} lines ---`);
  console.log('================================================================\n');

  if (!fs.existsSync(TARGET_DIR)) {
    console.error(`Target directory not found: ${TARGET_DIR}`);
    process.exit(1);
  }

  const files = scanFiles(TARGET_DIR);
  const results: FileCheckResult[] = [];
  let violations = 0;
  let warnings = 0;

  for (const file of files) {
    const content = fs.readFileSync(file, 'utf-8');
    // Normalize CRLF / LF line count
    const lines = content.split(/\r?\n/).length;
    const relPath = path.relative(process.cwd(), file).replace(/\\/g, '/');

    let status: 'PASS' | 'WARN' | 'FAIL' = 'PASS';
    if (lines > MAX_LINES_PER_FILE) {
      status = 'FAIL';
      violations++;
    } else if (lines >= WARNING_THRESHOLD) {
      status = 'WARN';
      warnings++;
    }

    results.push({ filePath: file, relativePath: relPath, lineCount: lines, status });
  }

  // Print results
  for (const r of results) {
    if (r.status === 'FAIL') {
      console.error(`[FAIL] ${r.relativePath.padEnd(65)} : ${r.lineCount} lines (EXCEEDS ${MAX_LINES_PER_FILE} limit)`);
    } else if (r.status === 'WARN') {
      console.warn(`[WARN] ${r.relativePath.padEnd(65)} : ${r.lineCount} lines (approaching limit)`);
    }
  }

  console.log(`\nScanned ${results.length} files in ${path.relative(process.cwd(), TARGET_DIR)}:`);
  console.log(`  Passed (< ${WARNING_THRESHOLD} lines)    : ${results.length - violations - warnings}`);
  console.log(`  Warnings (${WARNING_THRESHOLD}-${MAX_LINES_PER_FILE} lines) : ${warnings}`);
  console.log(`  Violations (> ${MAX_LINES_PER_FILE} lines): ${violations}`);

  if (violations > 0) {
    console.error(`\n[ERROR] Rule 12 Violation: ${violations} file(s) exceed the strict 250-line limit! Refactor into modular sub-controllers.`);
    return false;
  }

  console.log('\n[PASS] All files strictly satisfy Rule 12 (< 250 lines). Modularity intact.');
  return true;
}

if (require.main === module || !process.env.TEST_ENV) {
  const isClean = checkFileLimits();
  if (!isClean) {
    process.exit(1);
  }
}

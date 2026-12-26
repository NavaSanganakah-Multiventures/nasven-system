// Compare the PR merge result to the target branch, including deleted files.
import { execFileSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';

function inventory(ref) {
  const dir = 'backend/shared/database/migrations/';
  const entries = execFileSync('git', ['ls-tree', '-z', '-r', ref, '--', dir], { encoding: 'utf8' });
  return new Map(entries.split('\0').filter(Boolean).map(entry => {
    const tab = entry.indexOf('\t');
    return [entry.slice(tab + 1 + dir.length), entry.slice(0, tab)];
  }).filter(([name]) => name.endsWith('.sql')));
}

export function verify(base, head) {
  if (!base.size) throw new Error('Missing migration history on base revision');
  let last = 0;
  for (const [name, blob] of base) {
    if (head.get(name) !== blob) throw new Error('Immutable migration changed or missing: ' + name);
    last = Math.max(last, Number(name.slice(0, 4)));
  }
  const numbers = new Set();
  for (const [name, blob] of head) {
    if (!/^\d{4}_[A-Za-z0-9_-]+\.sql$/.test(name) || !blob.startsWith('100644 blob ')) {
      throw new Error('Expected a regular numbered migration: ' + name);
    }
    const version = Number(name.slice(0, 4));
    if (numbers.has(version)) throw new Error('Duplicate migration version: ' + name);
    if (!base.has(name) && version <= last) throw new Error('Out-of-order migration: ' + name);
    numbers.add(version);
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const base = process.env.BASE_SHA;
  if (!base || !/^[a-f0-9]{40}$/.test(base)) throw new Error('Missing PR base SHA');
  const merge = process.env.MERGE_SHA;
  if (!merge || !/^[a-f0-9]{40}$/.test(merge)) throw new Error('Missing PR merge SHA');
  verify(inventory(base), inventory(merge));
  console.log('Migration history unchanged and versions unique');
}

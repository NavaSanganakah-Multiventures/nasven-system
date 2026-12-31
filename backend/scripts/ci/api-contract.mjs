import { existsSync, readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

export function check(before, after, files, body, present = files) {
  const errors = [];
  const old = new Set(before);
  const current = new Set(after);
  const major = route => Number(route.match(/^\S+ \/api\/v([1-9]\d*)(?:\/|$)/)?.[1]);
  if (!before.some(major)) errors.push('Missing baseline API routes');
  for (const route of before) {
    if (!current.has(route)) errors.push('Restore existing route: ' + route);
  }
  const added = after.filter(route => !old.has(route));
  for (const route of added) {
    if (!major(route) && !/^\S+ \/(?:health|live|metrics|\.well-known\/.+)?$/.test(route))
      errors.push('Unversioned route: ' + route);
  }
  const core = files.some(path => path.startsWith('backend/services/core-api/src/'));
  const docs = files.some(path => /^backend\/docs\/.+\.md$/.test(path));
  const source = files.some(path =>
    /^(backend\/services\/core-api\/src\/|frontend\/packages\/(sdk|types)\/).+\.[cm]?[jt]sx?$/.test(path));
  if (!source && !docs && !added.length) return errors;
  // Only accept a contiguous metadata block starting at the very first line.
  // Stop before Markdown examples, comments, quoted text or free prose.
  // The repository review bot wraps the original PR text in this heading.
  body = body.replace(/^## \*\*User description\*\*\r?\n(?:[ \t]*\r?\n)*/, '');
  const header = [];
  for (const line of body.split(/\r?\n/)) {
    if (!/^(API compatibility|Internal rationale|Migration guide|Consumer notice|Sunset plan|Rollback):/i.test(line)
        || line.includes('<!--')) break;
    header.push(line);
  }
  body = header.join('\n');
  const labels = [...body.matchAll(/^API compatibility: *(compatible|breaking|internal) *\r?$/gim)];
  const kind = labels[0]?.[1].toLowerCase();
  if (labels.length !== 1 || !/^API compatibility: *(compatible|breaking|internal) *$/i.test(header[0] ?? ''))
    errors.push('Provide one API compatibility classification on the first line (Rule 27)');
  if (kind === 'internal') {
    if (added.length || !/^Internal rationale: *\S/i.test(header[1] ?? ''))
      errors.push('Internal requires an immediately adjacent rationale and unchanged routes');
    return errors;
  }
  if (!source && !added.length) errors.push('Docs-only edits require internal with a rationale');
  if (!core && !added.length && kind === 'compatible') {
    const sdk = present.filter(path => /^frontend\/packages\/(sdk|types)\//.test(path));
    if (!sdk.some(path => /\.md$/.test(path))) errors.push('Update package documentation');
    if (!sdk.some(path => /\.(test|spec)\.[cm]?[jt]sx?$/.test(path))) errors.push('Update package tests');
    return errors;
  }
  if (!present.some(path => /^backend\/docs\/(?!api-versioning\.md$).+\.md$/.test(path)))
    errors.push('Update canonical module documentation');
  if (!present.some(path => /^backend\/tests\/.+\.[cm]?[jt]s$/.test(path)))
    errors.push('Add or update API tests');
  const higher = added.some(route => major(route) > Math.max(...before.map(major).filter(Boolean)));
  if (higher && !present.includes('backend/docs/api-versioning.md')) errors.push('Update API lifecycle');
  if (kind === 'breaking') {
    if (!higher) errors.push('Add a higher major alongside existing routes');
    for (const field of ['Migration guide', 'Consumer notice', 'Sunset plan', 'Rollback']) {
      if (!new RegExp('^' + field + ': *\\S', 'im').test(body)) errors.push('Missing ' + field);
    }
  }
  return errors;
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const read = name => readFileSync(process.argv[2] + '/' + name, 'utf8');
  const body = JSON.parse(readFileSync(process.env.GITHUB_EVENT_PATH, 'utf8')).pull_request.body || '';
  const paths = read("files").split("\0").filter(Boolean);
  const errors = check(JSON.parse(read('before')), JSON.parse(read('after')),
    paths, body, paths.filter(existsSync));
  for (const message of errors) console.error(message);
  if (errors.length) process.exitCode = 1;
}

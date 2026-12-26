// Run from the repository root. Keep the Vite worker on its own deploy path.
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

export function selectApps(apps, paths, includeStatic = false) {
  const shared = paths.some(p => p.startsWith('frontend/packages/'));
  const config = paths.some(p => p.startsWith('frontend/cloudflare/') || p === 'scripts/frontend/hostname-for.sh');
  const docsContent = paths.some(p => p.startsWith('backend/docs/') && p.endsWith('.md'));
  return apps.filter(app => {
    const vite = app === 'acharypdt-site';
    if (vite && !includeStatic) return false;
    return shared || (!vite && config) || (app === 'docs' && docsContent) || paths.some(p => p.startsWith('frontend/apps/' + app + '/'));
  });
}

export function discoverApps(root = 'frontend/apps', includeStaticExports = false) {
  return readdirSync(root).filter(app => {
    if (!/^[a-z0-9][a-z0-9-]*$/.test(app) || !existsSync(`${root}/${app}/package.json`)) return false;
    for (const extension of ['ts', 'js', 'mjs']) {
      const config = `${root}/${app}/next.config.${extension}`;
      if (!includeStaticExports && existsSync(config) && /output\s*:\s*['"]export['"]/.test(readFileSync(config, 'utf8'))) return false;
    }
    return true;
  });
}

export function changedPaths(base, head, isPR) {
  if (!base || !head || ![base, head].every(s => /^[a-f0-9]{40}$/.test(s))) {
    throw new Error('Expected base and head commit SHAs');
  }
  if (/^0+$/.test(base)) return ['frontend/packages/'];
  const range = base + (isPR ? '...' : '..') + head;
  return execFileSync('git', ['diff', '--no-renames', '--name-only', '-z', range, '--',
    'frontend/', 'backend/docs/', 'scripts/frontend/hostname-for.sh'], { encoding: 'utf8', maxBuffer: 8 * 1024 * 1024 }).split('\0').filter(Boolean);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const includeStatic = process.argv.includes('--include-static');
  const apps = discoverApps('frontend/apps', includeStatic);
  const { BASE_SHA, HEAD_SHA, GITHUB_EVENT_NAME } = process.env;
  const paths = changedPaths(BASE_SHA, HEAD_SHA, GITHUB_EVENT_NAME === 'pull_request');
  console.log(JSON.stringify(selectApps(apps, paths, includeStatic)));
}

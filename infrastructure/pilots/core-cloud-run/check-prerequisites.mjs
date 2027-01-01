// Offline only. Check the candidate image's source tree before replacing placeholders.
import {isIP} from 'node:net';
import {readFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';

export function checkPrerequisites(scheduler, server, perimeter) {
  if (!/env\.PLATFORM\s*===\s*['"]cloud-run['"]\s*\?\s*new WorkersSchedulerAdapter\(/.test(scheduler))
    throw Error('Blocked until #956 external scheduler selection is present');
  const [startup, listener] = server.replace(/\/\*[\s\S]*?\*\//g,'').split(/^const server = serve\(/m);
  if (!/^assertCloudRunRuntime\(\{/m.test(startup) || !listener)
    throw Error('Blocked until #963 startup validation is present');
  for (const item of (perimeter || '').split(',')) {
    const [address, prefix, ...extra] = item.trim().split('/');
    const family = isIP(address);
    if (!family || extra.length || (prefix !== undefined &&
        (!/^[1-9][0-9]*$/.test(prefix) || Number(prefix) > (family === 4 ? 32 : 128))))
      throw Error('Invalid staging ADMIN_ALLOWED_IPS');
  }
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const read = path => readFileSync(new URL('../../../backend/services/core-api/src/' + path, import.meta.url), 'utf8');
  checkPrerequisites(read('core/adapters/scheduler/index.ts'), read('server.ts'), process.env.ADMIN_ALLOWED_IPS);
}

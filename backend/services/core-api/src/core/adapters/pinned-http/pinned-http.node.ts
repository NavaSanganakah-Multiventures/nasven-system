/** Node/VPS transport: resolve every answer, then pin the connection to a validated IP. */
import { isIP } from 'node:net';
import { PinnedHttpError } from './index';
import type { PinnedAddress, PinnedFetchOptions, PinnedFetchResult, PinnedHttpAdapter } from './index';

export class NodePinnedHttpAdapter implements PinnedHttpAdapter {
  async lookup(host: string): Promise<PinnedAddress[]> {
    const { lookup } = await import('node:dns/promises');
    try {
      const answers = await lookup(host, { all: true });
      return answers.map((answer) => ({ address: answer.address, family: answer.family === 6 ? 6 : 4 }));
    } catch { throw new PinnedHttpError('UNREACHABLE'); }
  }

  async fetch(url: URL, pinned: PinnedAddress | null, opts: PinnedFetchOptions): Promise<PinnedFetchResult> {
  const https = await import('node:https');
  const host = url.hostname.replace(/^\[|\]$/g, '');
  return new Promise<PinnedFetchResult>((resolve, reject) => {
    let settled = false;
    const done = (fn: () => void) => {
      if (settled) return;
      settled = true;
      fn();
    };
    const req = https.request(
      {
        hostname: host,
        port: url.port ? Number(url.port) : 443,
        path: `${url.pathname}${url.search}`,
        method: opts.method ?? 'GET',
        headers: {
          ...opts.headers, Host: url.host,
          ...(opts.body !== undefined ? { 'Content-Length': Buffer.byteLength(opts.body) } : {}),
        },
        ...(!isIP(host) ? { servername: host } : {}),
        timeout: opts.timeoutMs,
        ...(pinned
          ? {
              lookup: (_h, options, cb) => {
                if (options && typeof options === 'object' && (options as { all?: boolean }).all) {
                  (cb as (err: null, addrs: Array<{ address: string; family: number }>) => void)(null, [pinned]);
                } else {
                  cb(null, pinned.address, pinned.family);
                }
              },
            }
          : {}),
      },
      (res) => {
        const status = res.statusCode ?? 0;
        if (status >= 300 && status < 400) {
          req.destroy();
          return done(() => reject(new PinnedHttpError('REDIRECT')));
        }
        const rawLength = res.headers['content-length'];
        const declared = rawLength === undefined ? 0 : Number(rawLength);
        if ((rawLength !== undefined && !/^\d+$/.test(rawLength)) || !Number.isSafeInteger(declared)) {
          req.destroy();
          return done(() => reject(new PinnedHttpError('INVALID_LENGTH')));
        }
        if (declared > opts.maxBytes) {
          req.destroy();
          return done(() => reject(new PinnedHttpError('TOO_LARGE')));
        }
        const chunks: Buffer[] = [];
        let total = 0;
        res.on('data', (chunk: Buffer) => {
          total += chunk.length;
          if (total > opts.maxBytes) {
            req.destroy();
            return done(() => reject(new PinnedHttpError('TOO_LARGE')));
          }
          chunks.push(chunk);
        });
        res.on('end', () => {
          done(() =>
            resolve({
              status,
              contentType: String(res.headers['content-type'] ?? '').toLowerCase(),
              body: Buffer.concat(chunks, total).toString('utf8'),
            })
          );
        });
        res.on('error', () => done(() => reject(new PinnedHttpError('UNREACHABLE'))));
      }
    );
    req.on('timeout', () => {
      req.destroy();
      done(() => reject(new PinnedHttpError('UNREACHABLE')));
    });
    req.on('error', () => done(() => reject(new PinnedHttpError('UNREACHABLE'))));
    req.end(opts.body);
  });
  }
}

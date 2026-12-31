// Standalone AppSail entry point. Only synthetic staging lessons are in scope.
import { createServer } from 'node:http';
import { timingSafeEqual } from 'node:crypto';
import { pathToFileURL } from 'node:url';

export function formatter(token) {
  if (!/^[a-f0-9]{64}$/.test(token ?? '')) throw new Error('missing staging credential');
  const expected = Buffer.from('Bearer ' + token);
  const server = createServer({requestTimeout: 10000, headersTimeout: 5000}, async (req,res) => {
    const finish = (status, body = '') => {
      res.writeHead(status, {'Content-Type':'text/plain; charset=utf-8','Cache-Control':'no-store'});
      res.end(body);
    };
    if (req.method === 'GET' && req.url === '/health') return finish(200,'ok');
    if (req.method !== 'POST' || req.url !== '/v1/lesson') return finish(404);
    const auth = Buffer.from(req.headers.authorization || '');
    if (auth.length !== expected.length || !timingSafeEqual(auth,expected)) return finish(401);
    if (req.headers['content-type'] !== 'application/json') return finish(415);
    try {
      const chunks = [];
      let bytes = 0;
      for await (const chunk of req) {
        bytes += chunk.length;
        if (bytes > 65536) return finish(413);
        chunks.push(chunk);
      }
      const input = JSON.parse(Buffer.concat(chunks).toString('utf8'));
      if (typeof input?.draft !== 'string' || !input.draft.trim() ||
          input.draft.length > 16000 || Object.keys(input).length !== 1) return finish(400);
      return finish(200,'पाठ\n'+input.draft.trim().replace(/\r\n?/g,'\n'));
    } catch {
      return finish(400);
    }
  });
  return server;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const port = Number(process.env.X_ZOHO_CATALYST_LISTEN_PORT);
  if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error('invalid listen port');
  formatter(process.env.LESSON_FORMATTER_TOKEN).listen(port,'0.0.0.0');
}

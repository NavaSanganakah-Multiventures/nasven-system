import { Hono, type Context, type MiddlewareHandler } from 'hono';
import { turnstileConfig } from '../../core/runtime/turnstile';
import { ssoAttachCookieMiddleware } from '../../middlewares/sso-cookie.middleware';
import { AuthController } from './auth.controller';
import { MultiOrgController } from './multi-org.controller';

export const registrationRouter = new Hono();

function unavailable(c: Context) {
  return c.json({success: false, error: {code: 'CHECK_UNAVAILABLE', message: 'Verification unavailable'}}, 503);
}

registrationRouter.get('/registration-config', c => {
  c.header('Cache-Control', 'no-store');
  const settings = turnstileConfig();
  if (!settings) return unavailable(c);
  return c.json({success: true, data: {siteKey: settings.siteKey}});
});

const checkHuman: MiddlewareHandler = async (c, next) => {
  c.header('Cache-Control', 'no-store');
  const settings = turnstileConfig();
  if (!settings) return unavailable(c);
  const input = await c.req.json<{turnstileToken?: unknown}>().catch(() => null);
  const token = input?.turnstileToken;
  const reject = () => c.json({success: false, error: {
    code: 'HUMAN_CHECK_FAILED', message: 'Please repeat the verification',
  }}, 403);
  if (typeof token !== 'string' || !token.trim() || token.length > 2048) return reject();
  try {
    const result = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
      method: 'POST', redirect: 'error', signal: AbortSignal.timeout(5000),
      body: new URLSearchParams({secret: settings.secret, response: token}),
    });
    if (!result.ok) return unavailable(c);
    const data = await result.json() as {success?: boolean; hostname?: string; action?: string};
    if (data.success !== true || data.action !== 'register' ||
        typeof data.hostname !== 'string' || !settings.hosts.includes(data.hostname.toLowerCase())) return reject();
  } catch { return unavailable(c); }
  await next();
};

registrationRouter.post('/register', checkHuman, ssoAttachCookieMiddleware, AuthController.register);
registrationRouter.post('/signup', checkHuman, ssoAttachCookieMiddleware, AuthController.signup);
registrationRouter.post('/student/register', checkHuman, ssoAttachCookieMiddleware, AuthController.registerStudent);
registrationRouter.post('/register-org', checkHuman, ssoAttachCookieMiddleware, MultiOrgController.registerOrganization);

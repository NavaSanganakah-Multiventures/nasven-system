/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Superadmin-only OAuth client administration.
 *
 * Client registration lives behind the admin-only router, not the public auth
 * gateway: an ordinary account must never be able to mint a client that can ask
 * for other users' identities. The secret is returned exactly once on creation;
 * only its SHA-256 digest is stored.
 */

import { Context } from 'hono';
import { OAuthClientService } from './oauth-clients.service';
import { OAuthError } from './oauth.errors';
import { AdminAccessError, assertSuperAdminUser } from './admin-access';

const DENIED = {
  success: false,
  error: {
    code: 'SUPERADMIN_ONLY',
    message: 'इस काम के लिए सुपरएडमिन अधिकार चाहिए।',
  },
};

function failure(c: Context, err: unknown) {
  if (err instanceof AdminAccessError) return c.json(DENIED, 403);
  if (err instanceof OAuthError) {
    return c.json({ success: false, error: { code: err.code, message: err.message } }, err.status);
  }
  return c.json(
    { success: false, error: { code: 'OAUTH_CLIENT_FAILED', message: 'Request failed.' } },
    500
  );
}

async function requireSuperAdmin(c: Context): Promise<boolean> {
  const user = c.get('user') as { userId?: string } | undefined;
  if (!user?.userId) return false;
  await assertSuperAdminUser(user.userId);
  return true;
}

export class OAuthClientController {
  public static async create(c: Context) {
    c.header('Cache-Control', 'no-store');
    try {
      if (!(await requireSuperAdmin(c))) return c.json(DENIED, 403);
      const body = await c.req.json<Record<string, any>>().catch(() => null);
      const created = await OAuthClientService.create({
        name: body?.name,
        redirectUris: body?.redirectUris,
        isPublic: body?.isPublic,
      });
      return c.json({ success: true, data: created }, 201);
    } catch (err) {
      return failure(c, err);
    }
  }

  public static async list(c: Context) {
    c.header('Cache-Control', 'no-store');
    try {
      if (!(await requireSuperAdmin(c))) return c.json(DENIED, 403);
      return c.json({ success: true, data: { clients: await OAuthClientService.list() } });
    } catch (err) {
      return failure(c, err);
    }
  }

  public static async deactivate(c: Context) {
    try {
      if (!(await requireSuperAdmin(c))) return c.json(DENIED, 403);
      const clientId = String(c.req.param('clientId') || '');
      await OAuthClientService.deactivate(clientId);
      return c.json({ success: true, data: { clientId, deactivated: true } });
    } catch (err) {
      return failure(c, err);
    }
  }
}

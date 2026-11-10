/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Books Module — GST Credential Controller
 *
 * Secrets go in, never come back out. The dashboard only ever sees which
 * fields are filled and whether the connection works.
 */

import { Context } from 'hono';
import {
  deleteCredential,
  listCredentials,
  saveCredentials,
  testCredential,
} from './books.credentials.service';

function orgIdOf(c: Context): string {
  return (c.get('orgId') as string) || (c.get('user') as any)?.orgId;
}

function fail(c: Context, err: any) {
  const message = String(err?.message || 'Unexpected error');
  const code = message.split(':')[0] || 'CREDENTIAL_ERROR';
  const status = code === 'CREDENTIAL_INVALID' ? 400 : 500;
  return c.json({ success: false, error: { code, message } }, status as any);
}

export class BooksCredentialsController {
  public static async list(c: Context) {
    try {
      const credentials = await listCredentials(orgIdOf(c));
      return c.json({ success: true, data: { total: credentials.length, credentials } });
    } catch (err) {
      return fail(c, err);
    }
  }

  public static async save(c: Context) {
    try {
      const body = await c.req.json();
      const user = c.get('user') as any;
      const credential = await saveCredentials(orgIdOf(c), {
        provider: body.provider,
        providerName: body.providerName,
        gstin: body.gstin,
        environment: body.environment,
        baseUrl: body.baseUrl,
        clientId: body.clientId,
        clientSecret: body.clientSecret,
        username: body.username,
        password: body.password,
        createdBy: user?.userId || null,
      });
      return c.json({ success: true, data: credential }, 201);
    } catch (err) {
      return fail(c, err);
    }
  }

  public static async remove(c: Context) {
    try {
      const removed = await deleteCredential(orgIdOf(c), c.req.param('id') ?? '');
      if (!removed) {
        return c.json(
          { success: false, error: { code: 'CREDENTIAL_NOT_FOUND', message: 'Credential not found.' } },
          404
        );
      }
      return c.json({ success: true, data: { deleted: true } });
    } catch (err) {
      return fail(c, err);
    }
  }

  public static async test(c: Context) {
    try {
      const result = await testCredential(orgIdOf(c), c.req.param('id') ?? '');
      return c.json({ success: result.ok, data: result }, result.ok ? 200 : 400);
    } catch (err) {
      return fail(c, err);
    }
  }
}

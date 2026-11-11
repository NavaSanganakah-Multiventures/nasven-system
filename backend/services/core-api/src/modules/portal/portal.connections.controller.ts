/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Client Portal — Connections Controller (Rule 16 §3, §5)
 *
 * Superadmin-only. Every response is the public projection; no endpoint in
 * this file can return a credential.
 */

import { Context } from 'hono';
import { PortalConnectionsService } from './portal.connections.service';
import { PortalGithubService } from './portal.github.service';
import { isPortalProvider, isUuid, PortalProvider } from './portal.types';

function fail(c: Context, code: string, message: string, status: 400 | 404 | 409 | 500 | 501) {
  return c.json({ success: false, error: { code, message } }, status);
}

/** orgId comes from the request (superadmin acts for a client), never from a model. */
function resolveOrgId(c: Context): string | null {
  const fromQuery = c.req.query('orgId');
  return isUuid(fromQuery) ? fromQuery : null;
}

export class PortalConnectionsController {
  /** GET /api/v1/portal/connections?orgId=… */
  public static async list(c: Context) {
    const orgId = resolveOrgId(c);
    if (!orgId) return fail(c, 'INVALID_ORG_ID', 'orgId must be a valid UUID', 400);
    try {
      const connections = await PortalConnectionsService.listByOrg(orgId);
      return c.json({ success: true, data: { total: connections.length, connections } });
    } catch (err: any) {
      return fail(c, 'LIST_CONNECTIONS_FAILED', err.message, 500);
    }
  }

  /** GET /api/v1/portal/connections/:provider?orgId=… */
  public static async status(c: Context) {
    const orgId = resolveOrgId(c);
    const provider = c.req.param('provider');
    if (!orgId) return fail(c, 'INVALID_ORG_ID', 'orgId must be a valid UUID', 400);
    if (!isPortalProvider(provider)) {
      return fail(c, 'INVALID_PROVIDER', 'Unknown portal provider', 400);
    }
    try {
      const connection = await PortalConnectionsService.getByProvider(orgId, provider);
      if (!connection) return fail(c, 'CONNECTION_NOT_FOUND', 'No connection for this provider', 404);
      return c.json({ success: true, data: connection });
    } catch (err: any) {
      return fail(c, 'CONNECTION_STATUS_FAILED', err.message, 500);
    }
  }

  /**
   * POST /api/v1/portal/connections
   * Body: { orgId, provider, secret, externalId?, scopes? }
   * The secret is encrypted before storage and never echoed back.
   */
  public static async connect(c: Context) {
    const body = await c.req.json().catch(() => null);
    const orgId = body?.orgId;
    const provider = body?.provider;
    const secret = typeof body?.secret === 'string' ? body.secret.trim() : '';
    const externalId = typeof body?.externalId === 'string' ? body.externalId.trim() : null;
    const scopes = Array.isArray(body?.scopes)
      ? body.scopes.filter((s: unknown) => typeof s === 'string').slice(0, 20)
      : [];

    if (!isUuid(orgId)) return fail(c, 'INVALID_ORG_ID', 'orgId must be a valid UUID', 400);
    if (!isPortalProvider(provider)) {
      return fail(c, 'INVALID_PROVIDER', 'Unknown portal provider', 400);
    }
    if (!secret) return fail(c, 'MISSING_SECRET', 'A credential is required', 400);

    // GitHub is connected through the App installation, not a pasted token.
    if (provider === 'github') {
      if (!externalId || !/^\d+$/.test(externalId)) {
        return fail(
          c,
          'INVALID_INSTALLATION',
          'GitHub connections need the numeric installationId as externalId',
          400
        );
      }
      if (!PortalGithubService.isConfigured()) {
        return fail(c, 'GITHUB_APP_NOT_CONFIGURED', 'GitHub App credentials are not configured', 501);
      }
    }

    try {
      const connection = await PortalConnectionsService.connect({
        orgId,
        provider: provider as PortalProvider,
        externalId,
        scopes,
        secret,
      });
      return c.json({ success: true, data: connection }, 201);
    } catch (err: any) {
      return fail(c, 'CONNECT_FAILED', err.message, 500);
    }
  }

  /**
   * POST /api/v1/portal/connections/:provider/verify?orgId=…
   * GitHub: confirms the installation belongs to our App and stamps the check.
   */
  public static async verify(c: Context) {
    const orgId = resolveOrgId(c);
    const provider = c.req.param('provider');
    if (!orgId) return fail(c, 'INVALID_ORG_ID', 'orgId must be a valid UUID', 400);
    if (!isPortalProvider(provider)) {
      return fail(c, 'INVALID_PROVIDER', 'Unknown portal provider', 400);
    }
    try {
      const connection = await PortalConnectionsService.getByProvider(orgId, provider);
      if (!connection) return fail(c, 'CONNECTION_NOT_FOUND', 'No connection for this provider', 404);

      if (provider === 'github') {
        if (!connection.externalId) {
          return fail(c, 'INVALID_INSTALLATION', 'Connection has no installation id', 409);
        }
        const installation = await PortalGithubService.verifyInstallation(connection.externalId);
        const updated = await PortalConnectionsService.markVerified(orgId, provider);
        return c.json({ success: true, data: { connection: updated, installation } });
      }

      // Other providers: verification lands with their adapters (Phase 4).
      return fail(c, 'VERIFY_NOT_IMPLEMENTED', `Verification for ${provider} arrives in Phase 4`, 501);
    } catch (err: any) {
      return fail(c, 'VERIFY_FAILED', err.message, 500);
    }
  }

  /**
   * DELETE /api/v1/portal/connections/:provider?orgId=…
   * Cryptographic shredding of the stored credential (Rule 16 §4).
   */
  public static async revoke(c: Context) {
    const orgId = resolveOrgId(c);
    const provider = c.req.param('provider');
    if (!orgId) return fail(c, 'INVALID_ORG_ID', 'orgId must be a valid UUID', 400);
    if (!isPortalProvider(provider)) {
      return fail(c, 'INVALID_PROVIDER', 'Unknown portal provider', 400);
    }
    try {
      const connection = await PortalConnectionsService.revoke(orgId, provider);
      if (!connection) return fail(c, 'CONNECTION_NOT_FOUND', 'No connection for this provider', 404);
      return c.json({ success: true, message: 'Credential shredded; connection revoked.', data: connection });
    } catch (err: any) {
      return fail(c, 'REVOKE_FAILED', err.message, 500);
    }
  }
}

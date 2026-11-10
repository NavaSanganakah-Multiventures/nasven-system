/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Sovereign Custom Integrations Engine (Rule 09.8)
 * API Keys Controller
 * Rule 12 compliant: Sub-250 lines modular controller.
 */

import { Context } from 'hono';
import { ApiKeysService } from './api-keys.service';
import { publicErrorMessage } from '../../core/http/error-response';

export class ApiKeysController {
  public static async listKeys(c: Context) {
    const orgId = c.get('orgId') || c.get('user')?.orgId;
    if (!orgId) {
      return c.json({ success: false, error: { code: 'UNAUTHORIZED', message: 'Missing orgId' } }, 401);
    }

    try {
      const keys = await ApiKeysService.listKeys(orgId);
      return c.json({
        success: true,
        data: {
          total: keys.length,
          keys,
        },
      });
    } catch (err: any) {
      return c.json({ success: false, error: { code: 'LIST_FAILED', message: publicErrorMessage(err) } }, 500);
    }
  }

  public static async createKey(c: Context) {
    const orgId = c.get('orgId') || c.get('user')?.orgId;
    const user = c.get('user');
    const userId = user?.id || user?.sub || null;

    if (!orgId) {
      return c.json({ success: false, error: { code: 'UNAUTHORIZED', message: 'Missing orgId' } }, 401);
    }

    try {
      const body = await c.req.json();
      if (!body.name || typeof body.name !== 'string' || body.name.trim() === '') {
        return c.json(
          { success: false, error: { code: 'INVALID_INPUT', message: 'Key name is required' } },
          400
        );
      }

      const result = await ApiKeysService.createKey(orgId, userId, {
        name: body.name,
        scopes: Array.isArray(body.scopes) ? body.scopes : undefined,
        expiresInDays: typeof body.expiresInDays === 'number' ? body.expiresInDays : undefined,
      });

      return c.json(
        {
          success: true,
          data: {
            message: 'API Key created successfully. Store raw key securely; it will not be shown again.',
            apiKey: result.apiKey,
            key: result.record,
          },
        },
        201
      );
    } catch (err: any) {
      return c.json({ success: false, error: { code: 'CREATION_FAILED', message: publicErrorMessage(err) } }, 500);
    }
  }

  public static async revokeKey(c: Context) {
    const orgId = c.get('orgId') || c.get('user')?.orgId;
    const keyId = c.req.param('id');

    if (!orgId || !keyId) {
      return c.json({ success: false, error: { code: 'INVALID_REQUEST', message: 'Missing parameters' } }, 400);
    }

    try {
      const success = await ApiKeysService.revokeKey(orgId, keyId);
      if (!success) {
        return c.json({ success: false, error: { code: 'NOT_FOUND', message: 'API key not found' } }, 404);
      }
      return c.json({ success: true, data: { message: 'API key successfully revoked' } });
    } catch (err: any) {
      return c.json({ success: false, error: { code: 'REVOCATION_FAILED', message: publicErrorMessage(err) } }, 500);
    }
  }

  public static async deleteKey(c: Context) {
    const orgId = c.get('orgId') || c.get('user')?.orgId;
    const keyId = c.req.param('id');

    if (!orgId || !keyId) {
      return c.json({ success: false, error: { code: 'INVALID_REQUEST', message: 'Missing parameters' } }, 400);
    }

    try {
      const success = await ApiKeysService.deleteKey(orgId, keyId);
      if (!success) {
        return c.json({ success: false, error: { code: 'NOT_FOUND', message: 'API key not found' } }, 404);
      }
      return c.json({ success: true, data: { message: 'API key permanently deleted' } });
    } catch (err: any) {
      return c.json({ success: false, error: { code: 'DELETE_FAILED', message: publicErrorMessage(err) } }, 500);
    }
  }
}


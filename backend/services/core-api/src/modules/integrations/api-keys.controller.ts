/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Sovereign Custom Integrations Engine (Rule 09.8)
 * API Keys Controller
 * Rule 12 compliant: Sub-250 lines modular controller.
 */

import { Context } from 'hono';
import { logger } from '../../core/observability/logger';
import { ApiKeysService } from './api-keys.service';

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
    } catch {
      logger.error('integrations.api_keys_list_failed');
      return c.json({ success: false, error: { code: 'LIST_FAILED', message: 'API keys are unavailable.' } }, 500);
    }
  }

  public static async createKey(c: Context) {
    const orgId = c.get('orgId') || c.get('user')?.orgId;
    const user = c.get('user');
    const userId = user?.id || user?.sub || null;

    if (!orgId) {
      return c.json({ success: false, error: { code: 'UNAUTHORIZED', message: 'Missing orgId' } }, 401);
    }

    let body: Record<string, unknown>;
    try { body = await c.req.json<Record<string, unknown>>(); }
    catch { return c.json({ success: false, error: { code: 'INVALID_INPUT', message: 'Request body must be JSON.' } }, 400); }
    if (!body || typeof body !== 'object' || Array.isArray(body)) {
      return c.json({ success: false, error: { code: 'INVALID_INPUT', message: 'Key details are required.' } }, 400);
    }
    try {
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
    } catch {
      logger.error('integrations.api_keys_creation_failed');
      return c.json({ success: false, error: { code: 'CREATION_FAILED', message: 'API key could not be created.' } }, 500);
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
    } catch {
      logger.error('integrations.api_keys_revocation_failed');
      return c.json({ success: false, error: { code: 'REVOCATION_FAILED', message: 'API key could not be revoked.' } }, 500);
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
    } catch {
      logger.error('integrations.api_keys_delete_failed');
      return c.json({ success: false, error: { code: 'DELETE_FAILED', message: 'API key could not be deleted.' } }, 500);
    }
  }
}


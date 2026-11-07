/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Sovereign Custom Integrations Engine (Rule 09.8)
 * API Key Authentication Middleware for Third-Party / External Invocations
 * Rule 12 compliant: Sub-250 lines modular middleware.
 */

import { Context, Next } from 'hono';
import { ApiKeysService } from './api-keys.service';
import type { ApiKeyScope } from './integrations.types';

export function apiKeyAuth(requiredScopes: ApiKeyScope[] = []) {
  return async (c: Context, next: Next) => {
    let rawKey = c.req.header('x-api-key') || c.req.header('X-API-Key');

    if (!rawKey) {
      const authHeader = c.req.header('authorization') || c.req.header('Authorization');
      if (authHeader && authHeader.startsWith('Bearer nas_')) {
        rawKey = authHeader.replace(/^Bearer\s+/i, '').trim();
      }
    }

    if (!rawKey) {
      return c.json(
        {
          success: false,
          error: {
            code: 'API_KEY_REQUIRED',
            message: 'An API key is required. Provide via X-API-Key or Authorization: Bearer nas_live_...',
          },
        },
        401
      );
    }

    const verification = await ApiKeysService.verifyKey(rawKey);
    if (!verification.valid || !verification.record) {
      return c.json(
        {
          success: false,
          error: {
            code: 'INVALID_API_KEY',
            message: `API Key verification failed: ${verification.reason || 'Invalid key'}`,
          },
        },
        401
      );
    }

    const record = verification.record;
    const grantedScopes: string[] = Array.isArray(record.scopes) ? record.scopes : [];

    // Scope check: 'all' grants everything
    if (requiredScopes.length > 0 && !grantedScopes.includes('all')) {
      const hasAllScopes = requiredScopes.every((req) => grantedScopes.includes(req));
      if (!hasAllScopes) {
        return c.json(
          {
            success: false,
            error: {
              code: 'INSUFFICIENT_SCOPES',
              message: `This API key requires scopes: ${requiredScopes.join(', ')}`,
            },
          },
          403
        );
      }
    }

    (c as any).set('orgId', record.org_id);
    (c as any).set('apiKey', record);
    await next();
  };
}

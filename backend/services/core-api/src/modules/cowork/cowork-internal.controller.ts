/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Internal service-to-service API for the LangGraph python service:
 * list/call the conversation owner's MCP servers without forwarding any
 * user JWT. Auth is the shared x-cowork-secret (same secret the python
 * service already verifies on every run); userId is supplied by the
 * trusted internal caller and every server lookup stays user-scoped.
 * Mounted WITHOUT JWT authMiddleware (see cowork.routes.ts).
 */

import { Context } from 'hono';
import { integrations } from '../../core/config/env.integrations';
import { env } from '../../core/config/env';
import { CryptoEngine } from '../../core/security/crypto';
import { getMcpServer } from './cowork-integrations.service';
import { callMcpTool, listMcpTools } from './cowork-mcp';
import { CoworkError } from './cowork.types';
import { Body, body, fail, ok, requiredString } from './cowork-http';

function requireInternalSecret(c: Context): void {
  const expected = integrations.coworkLanggraphSecret();
  if (!expected) {
    if (env.NODE_ENV === 'production') {
      throw new CoworkError(503, 'NOT_CONFIGURED', 'COWORK_LANGGRAPH_SECRET सेट नहीं है');
    }
    return; // local dev without the shared secret: loopback only
  }
  const provided = c.req.header('x-cowork-secret') ?? '';
  if (!CryptoEngine.safeSecretEqual(provided, expected)) {
    throw new CoworkError(401, 'UNAUTHORIZED', 'आंतरिक प्रमाणीकरण विफल');
  }
}

function internalArgs(b: Body): Record<string, unknown> {
  const value = b.args;
  if (value === undefined || value === null) return {};
  if (typeof value !== 'object' || Array.isArray(value)) {
    throw new CoworkError(400, 'INVALID_INPUT', 'args ऑब्जेक्ट होना चाहिए');
  }
  if (JSON.stringify(value).length > 8000) {
    throw new CoworkError(400, 'INVALID_INPUT', 'args बहुत बड़ा है (अधिकतम 8000 अक्षर)');
  }
  return value as Record<string, unknown>;
}

export class CoworkInternalController {
  public static async listMcpTools(c: Context) {
    try {
      requireInternalSecret(c);
      const b = await body(c);
      const server = await getMcpServer(requiredString(b, 'userId', 64), requiredString(b, 'serverId', 64));
      return ok(c, { tools: await listMcpTools(server) });
    } catch (e) {
      return fail(c, e);
    }
  }

  public static async callMcpTool(c: Context) {
    try {
      requireInternalSecret(c);
      const b = await body(c);
      const server = await getMcpServer(requiredString(b, 'userId', 64), requiredString(b, 'serverId', 64));
      const toolName = requiredString(b, 'toolName', 120);
      const text = await callMcpTool(server, toolName, internalArgs(b));
      return ok(c, { text });
    } catch (e) {
      return fail(c, e);
    }
  }
}

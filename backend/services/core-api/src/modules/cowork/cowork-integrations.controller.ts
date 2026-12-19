/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Cowork integrations controller — MCP servers, custom APIs and attaching
 * documents into knowledge bases from URL / custom API / MCP / Zoho.
 */

import { Context } from 'hono';
import * as integrations from './cowork-integrations.service';
import * as kbSvc from './cowork-kb.service';
import * as moreConnectors from './cowork-more-connectors';
import { listMcpTools } from './cowork-mcp';
import {
  fetchDocumentFromUrl,
  importFromCustomApi,
  importFromMcpTool,
} from './cowork-document-import';
import { getZohoBooksModuleDocument } from './cowork-zoho-reads';
import { isZohoBooksModule } from './cowork-zoho-modules';
import type { ZohoBooksModule } from './cowork-zoho-modules';
import * as connectorDocs from './cowork-more-connector-docs';
import { recordUsage } from './cowork-usage.service';
import { CoworkError } from './cowork.types';
import {
  Body,
  body,
  fail,
  ok,
  optionalString,
  param,
  requiredString,
  userId,
} from './cowork-http';

function boolField(b: Body, key: string): boolean | undefined {
  if (b[key] === undefined) return undefined;
  if (typeof b[key] !== 'boolean') {
    throw new CoworkError(400, 'INVALID_INPUT', `${key} हाँ/नहीं होना चाहिए`);
  }
  return b[key] as boolean;
}

function argsField(b: Body): Record<string, unknown> {
  const value = b.args;
  if (value === undefined || value === null) return {};
  if (typeof value !== 'object' || Array.isArray(value)) {
    throw new CoworkError(400, 'INVALID_INPUT', 'args ऑब्जेक्ट होना चाहिए');
  }
  const serialized = JSON.stringify(value);
  if (serialized.length > 8000) {
    throw new CoworkError(400, 'INVALID_INPUT', 'args बहुत बड़ा है (अधिकतम 8000 अक्षर)');
  }
  return value as Record<string, unknown>;
}

export class CoworkIntegrationsController {
  public static async list(c: Context) {
    try {
      return ok(c, await integrations.listIntegrations(userId(c)));
    } catch (e) {
      return fail(c, e);
    }
  }

  public static async saveMcp(c: Context) {
    try {
      const b = await body(c);
      const row = await integrations.saveMcpServer(userId(c), {
        name: requiredString(b, 'name', 120),
        url: requiredString(b, 'url', 500),
        transport: optionalString(b, 'transport', 16),
        authHeaderName: optionalString(b, 'authHeaderName', 80),
        authValue: optionalString(b, 'authValue', 2000),
        oauthClientId: optionalString(b, 'oauthClientId', 200),
        oauthClientSecret: optionalString(b, 'oauthClientSecret', 2000),
        enabled: boolField(b, 'enabled'),
      });
      return ok(c, row, 201);
    } catch (e) {
      return fail(c, e);
    }
  }

  public static async deleteMcp(c: Context) {
    try {
      await integrations.deleteMcpServer(userId(c), param(c, 'id'));
      return ok(c, { deleted: true });
    } catch (e) {
      return fail(c, e);
    }
  }

  public static async testMcp(c: Context) {
    try {
      const server = await integrations.getMcpServer(userId(c), param(c, 'id'));
      try {
        const tools = await listMcpTools(server);
        await integrations.markIntegrationStatus('mcp', server.id, 'ok');
        await recordUsage({ userId: userId(c), eventType: 'integration_tested', metadata: { kind: 'mcp' } });
        return ok(c, { status: 'ok', tools });
      } catch (e) {
        await integrations.markIntegrationStatus('mcp', server.id, 'error');
        throw e;
      }
    } catch (e) {
      return fail(c, e);
    }
  }

  public static async saveApi(c: Context) {
    try {
      const b = await body(c);
      const row = await integrations.saveCustomApi(userId(c), {
        name: requiredString(b, 'name', 120),
        baseUrl: requiredString(b, 'baseUrl', 500),
        httpMethod: optionalString(b, 'httpMethod', 8),
        authType: optionalString(b, 'authType', 16),
        authKeyName: optionalString(b, 'authKeyName', 80),
        authValue: optionalString(b, 'authValue', 2000),
        documentsPath: optionalString(b, 'documentsPath', 200),
        enabled: boolField(b, 'enabled'),
      });
      return ok(c, row, 201);
    } catch (e) {
      return fail(c, e);
    }
  }

  public static async deleteApi(c: Context) {
    try {
      await integrations.deleteCustomApi(userId(c), param(c, 'id'));
      return ok(c, { deleted: true });
    } catch (e) {
      return fail(c, e);
    }
  }

  public static async testApi(c: Context) {
    try {
      const uid = userId(c);
      const api = await integrations.getCustomApi(uid, param(c, 'id'));
      try {
        const docs = await importFromCustomApi(uid, api.id);
        await integrations.markIntegrationStatus('custom_api', api.id, 'ok');
        return ok(c, {
          status: 'ok',
          documentsFound: docs.length,
          previewTitles: docs.slice(0, 10).map((d) => d.title),
        });
      } catch (e) {
        await integrations.markIntegrationStatus('custom_api', api.id, 'error');
        throw e;
      }
    } catch (e) {
      return fail(c, e);
    }
  }

  /** Attaches document(s) from url / custom_api / mcp / zoho into a knowledge base. */
  public static async attachDocument(c: Context) {
    try {
      const uid = userId(c);
      const kbId = param(c, 'id');
      const b = await body(c);
      const source = optionalString(b, 'source', 24) || 'url';
      let docs;
      if (source === 'url') {
        docs = [{ ...(await fetchDocumentFromUrl(requiredString(b, 'url', 1000))), source: 'url' as const }];
      } else if (source === 'custom_api') {
        const apiId = requiredString(b, 'integrationId', 64);
        docs = (await importFromCustomApi(uid, apiId)).map((d) => ({ ...d, source: 'custom_api' as const }));
      } else if (source === 'mcp') {
        const serverId = requiredString(b, 'integrationId', 64);
        const toolName = requiredString(b, 'toolName', 120);
        docs = (await importFromMcpTool(uid, serverId, toolName, argsField(b))).map((d) => ({
          ...d,
          source: 'mcp' as const,
        }));
      } else if (source === 'connector') {
        const provider = requiredString(b, 'provider', 32);
        if (!moreConnectors.MORE_CONNECTOR_PROVIDERS.includes(provider as any)) {
          throw new CoworkError(400, 'INVALID_INPUT', 'Connector invalid hai');
        }
        const query = optionalString(b, 'query', 200) ?? '';
        const maxRaw = b.max;
      let max = 20;
      if (maxRaw !== undefined && maxRaw !== null) {
        if (typeof maxRaw === 'number' && Number.isFinite(maxRaw)) max = maxRaw;
        else if (typeof maxRaw === 'string') {
          const parsed = Number(maxRaw);
          if (!Number.isFinite(parsed)) throw new CoworkError(400, 'INVALID_INPUT', 'max number hona chahiye');
          max = parsed;
        } else {
          throw new CoworkError(400, 'INVALID_INPUT', 'max number hona chahiye');
        }
      }
        docs = (await (async () => {
          switch (provider) {
            case 'gmail': return connectorDocs.fetchGmailDocuments(uid, query, max);
            case 'google_drive': return connectorDocs.fetchGoogleDriveDocuments(uid, query, max);
            case 'slack': return connectorDocs.fetchSlackDocuments(uid, optionalString(b, 'channel', 80) ?? '', max);
            case 'github': return connectorDocs.fetchGitHubDocuments(uid, '', max);
            case 'notion': return connectorDocs.fetchNotionDocuments(uid, query, max);
            default: throw new CoworkError(400, 'INVALID_INPUT', 'Connector invalid hai');
          }
        })()).map((d) => ({ ...d, source: 'connector' as const }));
      } else if (source === 'zoho') {
        const orgId = requiredString(b, 'organizationId', 40);
        const moduleRaw = optionalString(b, 'module', 32) ?? 'invoices';
        if (!isZohoBooksModule(moduleRaw)) {
          throw new CoworkError(400, 'INVALID_INPUT', 'Zoho Books module अमान्य है');
        }
        const recordId =
          optionalString(b, 'invoiceId', 64) ?? optionalString(b, 'recordId', 64) ?? undefined;
        const doc = await getZohoBooksModuleDocument(
          uid,
          orgId,
          moduleRaw as ZohoBooksModule,
          recordId
        );
        docs = [{ ...doc, source: 'zoho' as const }];
      } else {
        throw new CoworkError(400, 'INVALID_INPUT', 'source अमान्य है (url/custom_api/mcp/zoho/connector)');
      }
      const saved = [];
      for (const doc of docs.slice(0, 50)) {
        saved.push(
          await kbSvc.addKbDocument(uid, kbId, {
            title: doc.title.slice(0, 300),
            body: doc.body.slice(0, 100000),
            source: doc.source,
            sourceRef: doc.sourceRef,
          })
        );
      }
      await recordUsage({
        userId: uid,
        eventType: 'document_attached',
        metadata: { source, count: saved.length },
      });
      return ok(c, saved, 201);
    } catch (e) {
      return fail(c, e);
    }
  }
}

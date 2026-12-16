/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Cowork workspace controller — every handler is scoped to the logged-in
 * core-api user (single login). Errors use the standard envelope:
 * { success:false, error:{ code, message } }.
 */

import { Context } from 'hono';
import * as svc from './cowork.service';
import * as connectors from './cowork-connectors';
import { env } from '../../core/config/env';

type Body = Record<string, unknown>;

function fail(c: Context, e: unknown) {
  if (e instanceof svc.CoworkError) {
    return c.json(
      { success: false, error: { code: e.code, message: e.message } },
      e.status as 400 | 401 | 403 | 404 | 502 | 503
    );
  }
  throw e;
}

function ok(c: Context, data: unknown, status = 200) {
  return c.json({ success: true, data }, status as 200 | 201);
}

async function body(c: Context): Promise<Body> {
  const parsed = await c.req.json().catch(() => null);
  return parsed && typeof parsed === 'object' ? (parsed as Body) : {};
}

function userId(c: Context): string {
  const user = c.get('user') as { userId?: string } | undefined;
  if (!user?.userId) {
    throw new svc.CoworkError(401, 'UNAUTHORIZED', 'लॉगिन आवश्यक है');
  }
  return user.userId;
}

function param(c: Context, key: string): string {
  const value = c.req.param(key);
  if (!value) {
    throw new svc.CoworkError(400, 'INVALID_INPUT', `${key} आवश्यक है`);
  }
  return value;
}

function requiredString(body: Body, key: string, max: number): string {
  const value = body[key];
  if (typeof value !== 'string' || !value.trim()) {
    throw new svc.CoworkError(400, 'INVALID_INPUT', `${key} आवश्यक है`);
  }
  if (value.trim().length > max) {
    throw new svc.CoworkError(400, 'INVALID_INPUT', `${key} बहुत लंबा है (अधिकतम ${max} अक्षर)`);
  }
  return value.trim();
}

function optionalString(body: Body, key: string, max: number): string | undefined {
  const value = body[key];
  if (value === undefined) return undefined;
  if (typeof value !== 'string' || value.trim().length > max) {
    throw new svc.CoworkError(400, 'INVALID_INPUT', `${key} अमान्य है`);
  }
  return value.trim();
}

function stringArray(body: Body, key: string): string[] {
  const value = body[key];
  if (value === undefined) return [];
  if (!Array.isArray(value) || value.some((v) => typeof v !== 'string' || v.length > 80)) {
    throw new svc.CoworkError(400, 'INVALID_INPUT', `${key} अक्षर-तालिका होनी चाहिए`);
  }
  return value as string[];
}

const IMAGE_MIMES = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'];

export function validateContent(raw: unknown): { content: svc.ChatContent; firstText?: string } {
  if (typeof raw === 'string') {
    const text = raw.trim();
    if (!text) throw new svc.CoworkError(400, 'INVALID_INPUT', 'संदेश खाली है');
    if (text.length > 8000) {
      throw new svc.CoworkError(400, 'INVALID_INPUT', 'संदेश बहुत लंबा है (अधिकतम 8000 अक्षर)');
    }
    return { content: text, firstText: text };
  }
  if (Array.isArray(raw) && raw.length >= 1 && raw.length <= 4) {
    let firstText: string | undefined;
    let hasUsable = false;
    const blocks: Array<Record<string, unknown>> = [];
    for (const block of raw) {
      if (!block || typeof block !== 'object') {
        throw new svc.CoworkError(400, 'INVALID_INPUT', 'संदेश खंड अमान्य है');
      }
      const b = block as Record<string, unknown>;
      if (b.type === 'text') {
        if (typeof b.text !== 'string' || !b.text.trim() || b.text.length > 8000) {
          throw new svc.CoworkError(400, 'INVALID_INPUT', 'पाठ खंड अमान्य है');
        }
        if (!firstText) firstText = b.text.trim();
        hasUsable = true;
        blocks.push({ type: 'text', text: b.text });
      } else if (b.type === 'image') {
        const mime = typeof b.mimeType === 'string' ? b.mimeType : '';
        const data = typeof b.data === 'string' ? b.data : '';
        if (!IMAGE_MIMES.includes(mime) || !data || data.length > 12_000_000 || !/^[A-Za-z0-9+/=\s]+$/.test(data)) {
          throw new svc.CoworkError(400, 'INVALID_INPUT', 'छवि खंड अमान्य है (jpeg/png/webp/gif, base64)');
        }
        hasUsable = true;
        blocks.push({ type: 'image', mimeType: mime, data });
      } else {
        throw new svc.CoworkError(400, 'INVALID_INPUT', 'संदेश खंड का प्रकार समर्थित नहीं है');
      }
    }
    if (!hasUsable) throw new svc.CoworkError(400, 'INVALID_INPUT', 'संदेश खाली है');
    return { content: blocks, firstText };
  }
  throw new svc.CoworkError(400, 'INVALID_INPUT', 'संदेश पाठ या खंड-तालिका होनी चाहिए');
}

export class CoworkController {
  public static async getStatus(c: Context) {
    try {
      return ok(c, await svc.langgraphStatus());
    } catch (e) {
      return fail(c, e);
    }
  }

  /* Agents */
  public static async listAgents(c: Context) {
    try {
      return ok(c, await svc.listAgents(userId(c)));
    } catch (e) {
      return fail(c, e);
    }
  }

  public static async createAgent(c: Context) {
    try {
      const b = await body(c);
      const row = await svc.createAgent(userId(c), {
        name: requiredString(b, 'name', 200),
        description: optionalString(b, 'description', 2000) ?? '',
        skills: stringArray(b, 'skills'),
        graphId: optionalString(b, 'graphId', 40),
      });
      return ok(c, row, 201);
    } catch (e) {
      return fail(c, e);
    }
  }

  public static async updateAgent(c: Context) {
    try {
      const b = await body(c);
      const row = await svc.updateAgent(userId(c), param(c, 'id'), {
        name: optionalString(b, 'name', 200),
        description: optionalString(b, 'description', 2000),
        skills: b.skills === undefined ? undefined : stringArray(b, 'skills'),
        graphId: optionalString(b, 'graphId', 40),
      });
      return ok(c, row);
    } catch (e) {
      return fail(c, e);
    }
  }

  public static async deleteAgent(c: Context) {
    try {
      await svc.deleteAgent(userId(c), param(c, 'id'));
      return ok(c, { deleted: true });
    } catch (e) {
      return fail(c, e);
    }
  }

  /* Skills */
  public static async listSkills(c: Context) {
    try {
      return ok(c, await svc.listSkills(userId(c)));
    } catch (e) {
      return fail(c, e);
    }
  }

  public static async createSkill(c: Context) {
    try {
      const b = await body(c);
      const row = await svc.createSkill(userId(c), {
        name: requiredString(b, 'name', 200),
        description: requiredString(b, 'description', 2000),
        instructions: optionalString(b, 'instructions', 20000),
      });
      return ok(c, row, 201);
    } catch (e) {
      return fail(c, e);
    }
  }

  public static async updateSkill(c: Context) {
    try {
      const b = await body(c);
      const row = await svc.updateSkill(userId(c), param(c, 'id'), {
        name: optionalString(b, 'name', 200),
        description: optionalString(b, 'description', 2000),
        instructions: optionalString(b, 'instructions', 20000),
      });
      return ok(c, row);
    } catch (e) {
      return fail(c, e);
    }
  }

  public static async deleteSkill(c: Context) {
    try {
      await svc.deleteSkill(userId(c), param(c, 'id'));
      return ok(c, { deleted: true });
    } catch (e) {
      return fail(c, e);
    }
  }

  public static async setSkillEnabled(c: Context) {
    try {
      const b = await body(c);
      if (typeof b.enabled !== 'boolean') {
        throw new svc.CoworkError(400, 'INVALID_INPUT', 'enabled हाँ/नहीं होना चाहिए');
      }
      const row = await svc.setSkillEnabled(userId(c), param(c, 'id'), b.enabled);
      return ok(c, row);
    } catch (e) {
      return fail(c, e);
    }
  }

  /* Schedules */
  public static async listSchedules(c: Context) {
    try {
      return ok(c, await svc.listSchedules(userId(c)));
    } catch (e) {
      return fail(c, e);
    }
  }

  public static async createSchedule(c: Context) {
    try {
      const b = await body(c);
      const row = await svc.createSchedule(userId(c), {
        name: requiredString(b, 'name', 200),
        prompt: requiredString(b, 'prompt', 8000),
        cronExpr: optionalString(b, 'cronExpr', 120) || '0 9 * * *',
        enabled: typeof b.enabled === 'boolean' ? b.enabled : undefined,
      });
      return ok(c, row, 201);
    } catch (e) {
      return fail(c, e);
    }
  }

  public static async updateSchedule(c: Context) {
    try {
      const b = await body(c);
      const row = await svc.updateSchedule(userId(c), param(c, 'id'), {
        name: optionalString(b, 'name', 200),
        prompt: optionalString(b, 'prompt', 8000),
        cronExpr: optionalString(b, 'cronExpr', 120),
        enabled: typeof b.enabled === 'boolean' ? b.enabled : undefined,
      });
      return ok(c, row);
    } catch (e) {
      return fail(c, e);
    }
  }

  public static async deleteSchedule(c: Context) {
    try {
      await svc.deleteSchedule(userId(c), param(c, 'id'));
      return ok(c, { deleted: true });
    } catch (e) {
      return fail(c, e);
    }
  }

  public static async runScheduleNow(c: Context) {
    try {
      const uid = userId(c);
      const schedule = await svc.getSchedule(uid, param(c, 'id'));
      const conversation = await svc.createConversation(uid, null);
      const reply = await svc.sendConversationMessage(conversation, schedule.prompt);
      await svc.markScheduleRun(uid, schedule.id);
      await svc.touchConversation(uid, conversation.id, schedule.name);
      return ok(c, { conversationId: conversation.id, reply });
    } catch (e) {
      return fail(c, e);
    }
  }

  /* Knowledge bases */
  public static async listKnowledgeBases(c: Context) {
    try {
      return ok(c, await svc.listKnowledgeBases(userId(c)));
    } catch (e) {
      return fail(c, e);
    }
  }

  public static async createKnowledgeBase(c: Context) {
    try {
      const b = await body(c);
      const row = await svc.createKnowledgeBase(userId(c), requiredString(b, 'name', 200));
      return ok(c, row, 201);
    } catch (e) {
      return fail(c, e);
    }
  }

  public static async deleteKnowledgeBase(c: Context) {
    try {
      await svc.deleteKnowledgeBase(userId(c), param(c, 'id'));
      return ok(c, { deleted: true });
    } catch (e) {
      return fail(c, e);
    }
  }

  public static async addKbDocument(c: Context) {
    try {
      const b = await body(c);
      const row = await svc.addKbDocument(userId(c), param(c, 'id'), {
        title: requiredString(b, 'title', 300),
        body: requiredString(b, 'body', 100000),
      });
      return ok(c, row, 201);
    } catch (e) {
      return fail(c, e);
    }
  }

  public static async deleteKbDocument(c: Context) {
    try {
      await svc.deleteKbDocument(userId(c), param(c, 'kbId'), param(c, 'docId'));
      return ok(c, { deleted: true });
    } catch (e) {
      return fail(c, e);
    }
  }

  /* Conversations */
  public static async createConversation(c: Context) {
    try {
      const b = await body(c);
      const agentId = typeof b.agentId === 'string' && b.agentId ? b.agentId : null;
      const row = await svc.createConversation(userId(c), agentId);
      return ok(c, row, 201);
    } catch (e) {
      return fail(c, e);
    }
  }

  public static async listConversations(c: Context) {
    try {
      const limit = Number(c.req.query('limit') ?? 30);
      return ok(c, await svc.listConversations(userId(c), Number.isFinite(limit) ? limit : 30));
    } catch (e) {
      return fail(c, e);
    }
  }

  public static async getConversation(c: Context) {
    try {
      const uid = userId(c);
      const conversation = await svc.getConversation(uid, param(c, 'id'));
      const rawMessages = await svc.fetchThreadMessages(conversation).catch(() => [] as unknown[]);
      const messages = (Array.isArray(rawMessages) ? rawMessages : [])
        .filter((m) => m && typeof m === 'object')
        .map((m) => {
          const msg = m as { type?: string; role?: string; content?: unknown };
          const role = msg.type === 'ai' || msg.role === 'assistant' ? 'assistant' : 'user';
          let text = '';
          if (typeof msg.content === 'string') text = msg.content;
          else if (Array.isArray(msg.content)) {
            text = msg.content
              .map((b) =>
                b && typeof b === 'object' && 'text' in (b as Record<string, unknown>)
                  ? String((b as Record<string, unknown>).text ?? '')
                  : ''
              )
              .join('');
          }
          return { role, text };
        })
        .filter((m) => m.role === 'assistant' ? m.text.trim() : true);
      return ok(c, { conversation, messages });
    } catch (e) {
      return fail(c, e);
    }
  }

  public static async deleteConversation(c: Context) {
    try {
      await svc.deleteConversation(userId(c), param(c, 'id'));
      return ok(c, { deleted: true });
    } catch (e) {
      return fail(c, e);
    }
  }

  public static async sendMessage(c: Context) {
    try {
      const uid = userId(c);
      const conversation = await svc.getConversation(uid, param(c, 'id'));
      const b = await body(c);
      const { content, firstText } = validateContent(b.content);
      const reply = await svc.sendConversationMessage(conversation, content);
      await svc.touchConversation(uid, conversation.id, firstText);
      return ok(c, { reply, conversationId: conversation.id });
    } catch (e) {
      return fail(c, e);
    }
  }

  /** SSE stream of the same send; events: delta / done / error as data JSON. */
  public static async sendMessageStream(c: Context) {
    let conversation: svc.CoworkConversationRow;
    let content: svc.ChatContent;
    let firstText: string | undefined;
    try {
      const uid = userId(c);
      conversation = await svc.getConversation(uid, param(c, 'id'));
      const b = await body(c);
      const validated = validateContent(b.content);
      content = validated.content;
      firstText = validated.firstText;
    } catch (e) {
      return fail(c, e);
    }
    const encoder = new TextEncoder();
    const stream = new ReadableStream<Uint8Array>({
      start: async (controller) => {
        try {
          for await (const event of svc.streamConversationMessage(conversation, content)) {
            controller.enqueue(encoder.encode(`data: ${JSON.stringify(event)}\n\n`));
          }
          await svc
            .touchConversation(conversation.user_id, conversation.id, firstText)
            .catch(() => undefined);
        } catch (e) {
          const message =
            e instanceof svc.CoworkError ? e.message : 'एजेंट सेवा से उत्तर नहीं मिला';
          controller.enqueue(
            encoder.encode(`data: ${JSON.stringify({ type: 'error', message })}\n\n`)
          );
        } finally {
          controller.close();
        }
      },
    });
    return new Response(stream, {
      headers: {
        'Content-Type': 'text/event-stream',
        'Cache-Control': 'no-cache',
        Connection: 'keep-alive',
      },
    });
  }

  /** Internal-token guarded export consumed by langgraph_cowork/sync_skills.py. */
  public static async internalExportSkills(c: Context) {
    const token = process.env.COWORK_INTERNAL_TOKEN;
    if (!token) {
      return c.json(
        { success: false, error: { code: 'NOT_CONFIGURED', message: 'COWORK_INTERNAL_TOKEN सेट नहीं है' } },
        503
      );
    }
    if (c.req.header('x-cowork-internal-token') !== token) {
      return c.json(
        { success: false, error: { code: 'UNAUTHORIZED', message: 'आंतरिक टोकन अमान्य है' } },
        401
      );
    }
    try {
      return ok(c, await svc.listExportableSkills());
    } catch (e) {
      return fail(c, e);
    }
  }

  /* Connectors */
  public static async listConnectors(c: Context) {
    try {
      const conn = await connectors.getZohoConnection(userId(c));
      return ok(c, [
        {
          id: connectors.ZOHO_BOOKS_PROVIDER,
          name: 'ज़ोहो बुक्स',
          configured: connectors.zohoBooksConfigured(),
          connection: connectors.publicConnectionView(conn),
        },
        { id: 'gmail', name: 'जीमेल', configured: false, connection: null, comingSoon: true },
        { id: 'google_drive', name: 'गूगल ड्राइव', configured: false, connection: null, comingSoon: true },
        { id: 'slack', name: 'स्लैक', configured: false, connection: null, comingSoon: true },
        { id: 'github', name: 'गिटहब', configured: false, connection: null, comingSoon: true },
        { id: 'notion', name: 'नोट्शन', configured: false, connection: null, comingSoon: true },
      ]);
    } catch (e) {
      return fail(c, e);
    }
  }

  public static async startZohoBooks(c: Context) {
    try {
      if (!connectors.zohoBooksConfigured()) {
        throw new svc.CoworkError(
          503,
          'NOT_CONFIGURED',
          'ज़ोहो बुक्स अभी सेट नहीं है (ZOHO_BOOKS_CLIENT_ID / ZOHO_BOOKS_CLIENT_SECRET)'
        );
      }
      const state = await connectors.createZohoState(userId(c));
      const authorizeUrl = connectors.buildZohoAuthorizeUrl(state);
      if (c.req.query('format') === 'json') return ok(c, { authorizeUrl });
      return c.redirect(authorizeUrl, 302);
    } catch (e) {
      return fail(c, e);
    }
  }

  public static async zohoCallback(c: Context) {
    const page = (title: string, body: string, status = 200) =>
      c.html(
        `<!DOCTYPE html><html lang="hi"><head><meta charset="utf-8"><title>${title}</title></head>` +
          `<body style="font-family:sans-serif;padding:40px;text-align:center;background:#f7f6f3;color:#211d18">${body}</body></html>`,
        status as 200 | 400 | 502
      );
    try {
      const userIdFromState = await connectors.consumeZohoState(c.req.query('state'));
      if (!userIdFromState) {
        return page(
          'ज़ोहो संयोजन',
          '<p>सुरक्षा कोड अमान्य या समाप्त हो गया है। कृपया कोवर्क से फिर कनेक्ट करें।</p>',
          400
        );
      }
      const code = c.req.query('code');
      if (!code) {
        return page('ज़ोहो संयोजन', '<p>ज़ोहो से कोड नहीं मिला। कृपया फिर प्रयास करें।</p>', 400);
      }
      const tokens = await connectors.exchangeZohoCode(code);
      await connectors.upsertZohoConnection(userIdFromState, tokens);
      if (env.COWORK_FRONTEND_URL) {
        return c.redirect(`${env.COWORK_FRONTEND_URL}/cowork?cowork=connected`, 302);
      }
      return page(
        'ज़ोहो बुक्स जुड़ गया',
        '<h1>ज़ोहो बुक्स जुड़ गया</h1><p>अब आप कोवर्क पर लौटकर इनवॉयस देख सकते हैं।</p>'
      );
    } catch (e) {
      const raw = e instanceof svc.CoworkError ? e.message : 'कनेक्शन में त्रुटि हुई';
      const safe = raw.replace(/</g, '&lt;').replace(/>/g, '&gt;');
      return page('त्रुटि', `<p>${safe}</p><p>कृपया कोवर्क से फिर प्रयास करें।</p>`, 502);
    }
  }

  public static async disconnectZohoBooks(c: Context) {
    try {
      await connectors.deleteZohoConnection(userId(c));
      return ok(c, { deleted: true });
    } catch (e) {
      return fail(c, e);
    }
  }

  public static async listZohoInvoices(c: Context) {
    try {
      const pageNum = Number(c.req.query('page') ?? 1);
      const invoices = await connectors.listZohoInvoices(
        userId(c),
        c.req.query('organization_id') ?? '',
        Number.isFinite(pageNum) && pageNum > 0 ? Math.floor(pageNum) : 1
      );
      return ok(c, invoices);
    } catch (e) {
      return fail(c, e);
    }
  }
}

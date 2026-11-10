/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * AI Copilot Controller — Conversational AI & Tool Execution Endpoints
 * Rule 12 compliant: Sub-250 lines modular controller.
 */

import { Context } from 'hono';
import { AiCopilotService, MAX_MESSAGE_LENGTH } from './ai-copilot.service';

export class AiCopilotController {
  public static async chat(c: Context) {
    const orgId = c.get('orgId') || c.get('user')?.orgId;
    const userId = c.get('user')?.userId;

    if (!orgId || !userId) {
      return c.json({ success: false, error: { code: 'UNAUTHORIZED', message: 'Authentication required' } }, 401);
    }

    const body = await c.req.json().catch(() => ({}));
    const message = body.message || body.prompt;

    if (!message || typeof message !== 'string' || !message.trim()) {
      return c.json({ success: false, error: { code: 'INVALID_INPUT', message: 'message string is required' } }, 400);
    }
    if (message.length > MAX_MESSAGE_LENGTH) {
      return c.json(
        {
          success: false,
          error: {
            code: 'MESSAGE_TOO_LONG',
            message: `Message ${MAX_MESSAGE_LENGTH} akshar se lamba hai`,
            maxLength: MAX_MESSAGE_LENGTH,
          },
        },
        400
      );
    }

    try {
      const result = await AiCopilotService.chat(orgId, userId, message, body.conversationId);
      return c.json({ success: true, data: result });
    } catch (err: any) {
      return c.json({ success: false, error: { code: 'COPILOT_CHAT_FAILED', message: err.message } }, 500);
    }
  }

  public static async listConversations(c: Context) {
    const orgId = c.get('orgId') || c.get('user')?.orgId;
    const userId = c.get('user')?.userId;

    if (!orgId || !userId) {
      return c.json({ success: false, error: { code: 'UNAUTHORIZED', message: 'Authentication required' } }, 401);
    }

    try {
      const conversations = await AiCopilotService.listConversations(orgId, userId);
      return c.json({ success: true, data: { conversations } });
    } catch (err: any) {
      return c.json({ success: false, error: { code: 'LIST_FAILED', message: err.message } }, 500);
    }
  }

  public static async getConversation(c: Context) {
    const orgId = c.get('orgId') || c.get('user')?.orgId;
    const userId = c.get('user')?.userId;
    const id = c.req.param('id') || '';

    if (!orgId || !userId) {
      return c.json({ success: false, error: { code: 'UNAUTHORIZED', message: 'Authentication required' } }, 401);
    }

    try {
      const data = await AiCopilotService.getConversation(orgId, userId, id);
      return c.json({ success: true, data });
    } catch (err: any) {
      return c.json({ success: false, error: { code: 'NOT_FOUND', message: err.message } }, 404);
    }
  }

  public static async deleteConversation(c: Context) {
    const orgId = c.get('orgId') || c.get('user')?.orgId;
    const userId = c.get('user')?.userId;
    const id = c.req.param('id') || '';

    if (!orgId || !userId) {
      return c.json({ success: false, error: { code: 'UNAUTHORIZED', message: 'Authentication required' } }, 401);
    }

    try {
      const deleted = await AiCopilotService.deleteConversation(orgId, userId, id);
      if (!deleted) {
        return c.json({ success: false, error: { code: 'NOT_FOUND', message: 'Conversation not found' } }, 404);
      }
      return c.json({ success: true, message: 'Conversation deleted successfully' });
    } catch (err: any) {
      return c.json({ success: false, error: { code: 'DELETE_FAILED', message: err.message } }, 500);
    }
  }
}

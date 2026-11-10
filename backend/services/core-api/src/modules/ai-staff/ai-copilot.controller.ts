/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * AI Copilot Controller — Conversational AI & Tool Execution Endpoints
 * Rule 12 compliant: Sub-250 lines modular controller.
 */

import { Context } from 'hono';
import { logger } from '../../core/observability/logger';
import { isUuid } from '../../core/mesh/contact-resolver';
import { AiCopilotService, MAX_MESSAGE_LENGTH } from './ai-copilot.service';

/** Caller-facing text only; internals go to the log, never to the client. */
const fail = (c: Context, code: string, message: string, status: 400 | 401 | 404 | 500) =>
  c.json({ success: false, error: { code, message } }, status);

export class AiCopilotController {
  public static async chat(c: Context) {
    const orgId = c.get('orgId') || c.get('user')?.orgId;
    const userId = c.get('user')?.userId;

    if (!orgId || !userId) {
      return fail(c, 'UNAUTHORIZED', 'Authentication required', 401);
    }

    const body = await c.req.json().catch(() => ({}));
    const message = body.message || body.prompt;

    if (!message || typeof message !== 'string' || !message.trim()) {
      return fail(c, 'INVALID_INPUT', 'message string is required', 400);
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
    // A non-UUID id would reach a UUID column and surface as a 22P02 500.
    const conversationId = body.conversationId ?? null;
    if (conversationId && !isUuid(conversationId)) {
      return fail(c, 'INVALID_INPUT', 'conversationId must be a UUID', 400);
    }

    try {
      const result = await AiCopilotService.chat(orgId, userId, message, conversationId);
      return c.json({ success: true, data: result });
    } catch (err: any) {
      logger.error('copilot_chat_failed', { org_id: orgId, error: err?.message || 'unknown error' });
      return fail(c, 'COPILOT_CHAT_FAILED', 'Copilot is unavailable right now', 500);
    }
  }

  public static async listConversations(c: Context) {
    const orgId = c.get('orgId') || c.get('user')?.orgId;
    const userId = c.get('user')?.userId;

    if (!orgId || !userId) {
      return fail(c, 'UNAUTHORIZED', 'Authentication required', 401);
    }

    try {
      const conversations = await AiCopilotService.listConversations(orgId, userId);
      return c.json({ success: true, data: { conversations } });
    } catch (err: any) {
      logger.error('copilot_list_failed', { org_id: orgId, error: err?.message || 'unknown error' });
      return fail(c, 'LIST_FAILED', 'Conversations could not be loaded', 500);
    }
  }

  public static async getConversation(c: Context) {
    const orgId = c.get('orgId') || c.get('user')?.orgId;
    const userId = c.get('user')?.userId;
    const id = c.req.param('id') || '';

    if (!orgId || !userId) {
      return fail(c, 'UNAUTHORIZED', 'Authentication required', 401);
    }

    try {
      const data = await AiCopilotService.getConversation(orgId, userId, id);
      return c.json({ success: true, data });
    } catch (err: any) {
      // The service throws for "not yours" and "does not exist" alike, so the
      // caller learns nothing about other users' conversations.
      logger.warn('copilot_conversation_unavailable', {
        org_id: orgId,
        error: err?.message || 'unknown error',
      });
      return fail(c, 'NOT_FOUND', 'Conversation not found', 404);
    }
  }

  public static async deleteConversation(c: Context) {
    const orgId = c.get('orgId') || c.get('user')?.orgId;
    const userId = c.get('user')?.userId;
    const id = c.req.param('id') || '';

    if (!orgId || !userId) {
      return fail(c, 'UNAUTHORIZED', 'Authentication required', 401);
    }

    try {
      const deleted = await AiCopilotService.deleteConversation(orgId, userId, id);
      if (!deleted) {
        return fail(c, 'NOT_FOUND', 'Conversation not found', 404);
      }
      return c.json({ success: true, message: 'Conversation deleted successfully' });
    } catch (err: any) {
      logger.error('copilot_delete_failed', { org_id: orgId, error: err?.message || 'unknown error' });
      return fail(c, 'DELETE_FAILED', 'Conversation could not be deleted', 500);
    }
  }
}

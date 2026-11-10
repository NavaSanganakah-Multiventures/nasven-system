/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Headless Multi-Provider AI Controller
 * Pure REST API handler dispatching to AiOrchestrator.
 */

import { Context } from 'hono';
import { aiOrchestrator } from './ai.orchestrator';

export class AiController {
  public static async generateText(c: Context) {
    const body = await c.req.json().catch(() => ({}));
    const prompt = body.prompt;

    if (!prompt || typeof prompt !== 'string' || prompt.trim() === '') {
      return c.json(
        {
          success: false,
          error: { code: 'INVALID_INPUT', message: 'prompt string is required' },
        },
        400
      );
    }

    const requestedProvider =
      c.req.header('X-AI-Provider') || body.provider || body.preferredProvider;

    const result = await aiOrchestrator.generateText(
      {
        prompt: prompt.trim(),
        model: body.model,
        systemInstruction: body.systemInstruction,
        temperature: body.temperature,
        maxTokens: body.maxTokens,
      },
      requestedProvider
    );

    return c.json({
      success: true,
      data: result,
    });
  }

  public static async suggestSupportReply(c: Context) {
    const body = await c.req.json().catch(() => ({}));
    const ticketSubject = body.ticketSubject || 'General Inquiry';
    const customerMessage = body.customerMessage || '';

    const requestedProvider =
      c.req.header('X-AI-Provider') || body.provider || body.preferredProvider;

    const result = await aiOrchestrator.suggestReply(
      {
        ticketSubject,
        customerMessage,
      },
      requestedProvider
    );

    return c.json({
      success: true,
      data: result,
    });
  }

  public static async analyzeLead(c: Context) {
    const body = await c.req.json().catch(() => ({}));
    const requestedProvider =
      c.req.header('X-AI-Provider') || body.provider || body.preferredProvider;

    const result = await aiOrchestrator.analyzeLead(
      {
        notes: body.notes,
        leadText: body.leadText,
      },
      requestedProvider
    );

    return c.json({
      success: true,
      data: result,
    });
  }

  /** GET /api/v1/ai/capabilities — what is usable right now (dashboard badge) */
  public static async getCapabilities(c: Context) {
    const capabilities = await aiOrchestrator.getCapabilities();
    return c.json({
      success: true,
      data: capabilities,
      note: 'installable is always false — nothing is installed or pulled by the platform',
    });
  }

  public static async getConfig(c: Context) {
    const config = aiOrchestrator.getConfig();
    return c.json({
      success: true,
      data: config,
    });
  }

  public static async updateConfig(c: Context) {
    const body = await c.req.json().catch(() => ({}));
    const updated = aiOrchestrator.updateConfig(body);
    return c.json({
      success: true,
      data: updated,
    });
  }
}

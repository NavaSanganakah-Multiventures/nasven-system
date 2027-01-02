/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Headless Multi-Provider AI Controller
 * Pure REST API handler dispatching to AiOrchestrator.
 */

import { Context } from 'hono';
import { aiOrchestrator } from './ai.orchestrator';

export class AiController {
  public static async generateText(c: Context) {
    const body = await c.req.json<Record<string, any>>().catch(() => ({} as Record<string, any>));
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
    // Cost-amplification bounds (audit 2026-12-13): cap prompt size server-side.
    if (prompt.trim().length > 8000) {
      return c.json(
        { success: false, error: { code: 'INVALID_INPUT', message: 'prompt exceeds the maximum length' } },
        400
      );
    }

    const requestedProvider =
      c.req.header('X-AI-Provider') || body.provider || body.preferredProvider;

    // Client-chosen model/systemInstruction only for privileged callers;
    // everyone else gets platform defaults (prevents paid-quota steering).
    const user = c.get('user');
    const privileged = Boolean(user?.isSuperAdmin || user?.role === 'OWNER' || user?.role === 'ADMIN');
    const boundedMaxTokens =
      typeof body.maxTokens === 'number' && Number.isFinite(body.maxTokens)
        ? Math.min(Math.max(Math.floor(body.maxTokens), 1), 4096)
        : undefined;
    const boundedTemperature =
      typeof body.temperature === 'number' && Number.isFinite(body.temperature)
        ? Math.min(Math.max(body.temperature, 0), 2)
        : undefined;

    const result = await aiOrchestrator.generateText(
      {
        prompt: prompt.trim(),
        model: privileged ? body.model : undefined,
        systemInstruction: privileged ? body.systemInstruction : undefined,
        temperature: boundedTemperature,
        maxTokens: boundedMaxTokens,
        caller: user?.userId ? { userId: String(user.userId), orgId: user.orgId ? String(user.orgId) : undefined } : undefined,
      },
      requestedProvider
    );

    return c.json({
      success: true,
      data: result,
    });
  }

  public static async suggestSupportReply(c: Context) {
    const body = await c.req.json<Record<string, any>>().catch(() => ({} as Record<string, any>));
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
    const body = await c.req.json<Record<string, any>>().catch(() => ({} as Record<string, any>));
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
    const body = await c.req.json<Record<string, any>>().catch(() => ({} as Record<string, any>));
    const updated = aiOrchestrator.updateConfig(body);
    return c.json({
      success: true,
      data: updated,
    });
  }
}

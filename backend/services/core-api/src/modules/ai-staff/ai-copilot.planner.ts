/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * AI Copilot — model-driven tool planner
 *
 * The regex intents are the fast path (free, instant, predictable). Anything
 * they cannot classify comes here: the model sees the tool catalogue and either
 * picks exactly one read tool or says "no tool" so the normal chat reply runs.
 *
 * Guardrails: the plan is JSON-only, the tool must exist in the registry, and a
 * write is impossible because the registry only exposes reads.
 */

import { logger } from '../../core/observability/logger';
import { aiOrchestrator } from '../ai/ai.orchestrator';
import { findCopilotTool, isCopilotTool, toolCatalogueForPrompt } from './ai-copilot.tool-registry';

export interface CopilotPlan {
  tool: string;
  args: Record<string, any>;
  reason?: string;
}

const PLANNER_INSTRUCTION = [
  'Aap NASVEN AI Staff ke tool planner hain.',
  'Neeche diye gaye tools me se ZYADA SE ZYADA EK chunein, ya koi tool na chunein.',
  'Sirf JSON lautayein, koi prose nahi, koi markdown nahi.',
  'Format: {"tool": "<tool-name>" | null, "args": {}, "reason": "<chhota karan>"}',
  'Agar sawal in tools se related nahi hai to exactly: {"tool": null, "args": {}, "reason": "not a data question"}',
  'Tools:',
  toolCatalogueForPrompt(),
].join('\n');

/** Extracts and validates the planner's JSON. Anything doubtful becomes null. */
export const parsePlan = (raw: string): CopilotPlan | null => {
  if (!raw) return null;
  const start = raw.indexOf('{');
  const end = raw.lastIndexOf('}');
  if (start === -1 || end === -1 || end <= start) return null;

  let parsed: any;
  try {
    parsed = JSON.parse(raw.slice(start, end + 1));
  } catch {
    return null;
  }

  if (!parsed || typeof parsed !== 'object') return null;
  const tool = parsed.tool;
  if (typeof tool !== 'string' || !isCopilotTool(tool)) return null;

  const args = parsed.args && typeof parsed.args === 'object' && !Array.isArray(parsed.args)
    ? parsed.args
    : {};

  return {
    tool,
    args,
    reason: typeof parsed.reason === 'string' ? parsed.reason.slice(0, 200) : undefined,
  };
};

/** Asks the model to plan one tool call. Returns null when it declines. */
export const planWithModel = async (message: string): Promise<CopilotPlan | null> => {
  try {
    const result = await aiOrchestrator.generateText({
      prompt: `Owner ka sawal: "${message}"`,
      systemInstruction: PLANNER_INSTRUCTION,
      temperature: 0,
      maxTokens: 200,
    });
    return parsePlan(result.text);
  } catch (err: any) {
    logger.warn('copilot_planner_failed', { error: err?.message || 'unknown error' });
    return null;
  }
};

/** Convenience wrapper used by the intent router. */
export const planMessage = async (message: string): Promise<CopilotPlan | null> => {
  const plan = await planWithModel(message);
  if (!plan) return null;
  return findCopilotTool(plan.tool) ? plan : null;
};

/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * AI Copilot Intent Router — conversational branches for the copilot
 *
 * Kept out of ai-copilot.service.ts so the service stays a session store and
 * this file stays the only place where "what did the owner mean" is decided.
 * Rule 12 compliant.
 */

import { logger } from '../../core/observability/logger';
import { aiOrchestrator } from '../ai/ai.orchestrator';
import { CopilotToolResult, CopilotTools } from './ai-copilot.tools';
import { findCopilotTool } from './ai-copilot.tool-registry';
import { planMessage } from './ai-copilot.planner';
import { PolicyService } from './policy.service';

export type CopilotIntent = 'policy' | 'invoices' | 'absentees' | 'tickets' | 'deals' | 'fallback';

export interface IntentOutcome {
  reply: string;
  toolsCalled: Array<{ name: string; result: any }>;
  uiCardType?: CopilotToolResult['uiCardType'];
  uiData?: any;
}

/**
 * Branch order matters: "har Somwar bakaya fees ka reminder" is a policy, not an
 * invoice lookup, so policy is tested first. Exported for the guard suite, which
 * asserts the order without touching a database.
 */
const INTENT_PATTERNS: Array<{ intent: CopilotIntent; pattern: RegExp }> = [
  {
    intent: 'policy',
    pattern: /(har\s+(somwar|mangal|budh|guru|shukra|shani|ravivar|roj|mahine)|automate|policy\s+banao|niyam\s+banao)/i,
  },
  { intent: 'invoices', pattern: /(invoice|bill|overdue|bakaya|payment\s+pending|pending\s+amount)/i },
  { intent: 'absentees', pattern: /(absent|anupasthit|attendance|chhutti|gayab)/i },
  { intent: 'tickets', pattern: /(ticket|desk|support|complaint|shikayat|sla)/i },
  { intent: 'deals', pattern: /(deal|lead|pipeline|sales|crm|conversion)/i },
];

export const classifyIntent = (text: string): CopilotIntent =>
  INTENT_PATTERNS.find((entry) => entry.pattern.test(text.toLowerCase()))?.intent || 'fallback';

/** Wraps a tool result in the reply/card shape the controller returns. */
const fromTool = (toolRes: CopilotToolResult, reply: string): IntentOutcome => ({
  reply,
  toolsCalled: [{ name: toolRes.tool, result: toolRes.data }],
  uiCardType: toolRes.uiCardType,
  uiData: toolRes.data,
});

/**
 * Policy automation from chat. DRAFT only: Rule 14 §4.2 needs a dry-run and a
 * human confirmation before anything goes ACTIVE, so activation stays a separate
 * explicit call.
 */
const runPolicyDraft = async (orgId: string, userId: string, text: string): Promise<IntentOutcome> => {
  try {
    const created = await PolicyService.create(orgId, text, userId, false);
    const saved = created.record;
    const affected = created.preview?.affected ?? 0;
    const amount = (created.preview?.totalAmountPaise ?? 0) / 100;

    return {
      reply:
        `Niyam ka draft taiyaar hai (abhi **DRAFT**, chalu nahi):\n\n` +
        `• **Niyam:** ${saved.name}\n` +
        `• **Tool:** \`${saved.policy?.action?.tool || 'autonomous_action'}\`\n` +
        `• **Autonomy:** \`${saved.autonomy}\`\n` +
        `• **Aaj prabhav:** ${affected} records` +
        (amount > 0 ? ` · ₹${amount.toLocaleString('en-IN')}` : '') +
        `\n\nSahi lage to "haan chalu karo" likhein — tabhi ye ACTIVE hoga.` +
        (created.warnings?.length ? `\n\n⚠️ ${created.warnings.join(' · ')}` : ''),
      toolsCalled: [{ name: 'policy.create_draft', result: { policy: saved, preview: created.preview } }],
      uiCardType: 'policy',
      uiData: { policy: saved, preview: created.preview, warnings: created.warnings },
    };
  } catch (err: any) {
    logger.warn('copilot_policy_compile_failed', {
      org_id: orgId,
      error: err?.message || 'unknown error',
    });
    return {
      reply:
        'Niyam samajh nahi paya. Kripya samay aur karya saral bhasha me likhein, jaise: ' +
        '"har Somwar subah 9 baje bakaya fees ka reminder bhejo".',
      toolsCalled: [],
    };
  }
};

/** Free-text fallback: the LLM answers, and a failure never leaks err.message. */
const runFallback = async (orgId: string, text: string): Promise<IntentOutcome> => {
  // Model planning: anything the regex could not classify gets one read-tool
  // call if the model can map it to the catalogue, otherwise a normal chat
  // answer. The planner can only pick reads — writes stay deterministic.
  const plan = await planMessage(text);
  if (plan) {
    const tool = findCopilotTool(plan.tool);
    if (tool) {
      const toolRes = await tool.run(orgId, plan.args);
      return fromTool(toolRes, toolRes.summary);
    }
  }

  try {
    const aiRes = await aiOrchestrator.generateText({
      prompt: text,
      systemInstruction:
        'Aap NASVEN ke samprabhu (sovereign) AI Staff Copilot hain. ' +
        'Aap sanstha ke prabandhak ki sahayata karte hain. ' +
        'Aap LMS (School ERP), Books (GST Billing), CRM, Desk (Support), aur Astrology me saksham hain. ' +
        'Hamesha aadarpoorvak, spasht aur sankshipt Hindi ya English me uttar dein.',
      maxTokens: 500,
    });
    return {
      reply:
        aiRes.text ||
        'Mai aapke aadesh ko samajh gaya hoon. Kripya batayein mai aapki kya sahayata kar sakta hoon?',
      toolsCalled: [],
    };
  } catch (err: any) {
    logger.error('copilot_generation_failed', {
      org_id: orgId,
      error: err?.message || 'unknown error',
    });
    return {
      reply:
        'Namaste! Mai NASVEN AI Staff Copilot hoon. Aap mujhse overdues, attendance, support tickets, ' +
        'ya kisi bhi niyam ka draft banwa sakte hain.',
      toolsCalled: [],
    };
  }
};

export const resolveIntentOutcome = async (
  orgId: string,
  userId: string,
  text: string
): Promise<IntentOutcome> => {
  switch (classifyIntent(text)) {
    case 'policy':
      return runPolicyDraft(orgId, userId, text);
    case 'invoices': {
      const toolRes = await CopilotTools.getOverdueInvoices(orgId);
      return fromTool(toolRes, `${toolRes.summary}\n\nNiche overdue invoices ka vivaran diya gaya hai:`);
    }
    case 'absentees': {
      const toolRes = await CopilotTools.getTodayAbsentees(orgId);
      return fromTool(toolRes, toolRes.summary);
    }
    case 'tickets': {
      const toolRes = await CopilotTools.getOpenTickets(orgId);
      return fromTool(toolRes, toolRes.summary);
    }
    case 'deals': {
      const toolRes = await CopilotTools.getDealsPipeline(orgId);
      return fromTool(toolRes, toolRes.summary);
    }
    default:
      return runFallback(orgId, text);
  }
};

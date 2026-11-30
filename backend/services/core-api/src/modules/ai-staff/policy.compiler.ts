/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * AI Staff — Policy compiler (validation + AI fallback)
 *
 * Order of work: deterministic parser first (free, instant), then the existing
 * AI orchestrator with a strict JSON instruction. Neither path is trusted —
 * whatever comes back must pass `validatePolicy`, which checks the schema, the
 * tool/trigger catalogue, the tool's own ceiling and the organization ceiling.
 */

import { AiOrchestrator } from '../ai/ai.orchestrator';
import { deterministicCompile } from './policy.parser';
import {
  CompiledPolicy,
  CompileResult,
  OrgAiSettings,
  PolicySchema,
  PolicyValidationError,
  isWithinCeiling,
} from './ai-staff.types';
import { findTool, isKnownEvent, THRESHOLD_FIELDS, TOOL_CATALOG } from './policy.catalog';

const AI_SYSTEM_INSTRUCTION = [
  'You convert an Indian school/business owner request into ONE JSON policy object.',
  'Reply with JSON only. No markdown, no prose.',
  'Allowed tools:',
  ...TOOL_CATALOG.map((t) => `- ${t.name}: ${t.description}`),
  'Allowed triggers: schedule (5-field cron), event (attendance.marked, payment.received, scholar.created, invoice.overdue, ticket.created), threshold (field: outstanding_amount | consecutive_absent_days).',
  'Shape: {"name","trigger":{"type","cron|event|field"},"scope":{},"condition"?:{"field","op","value"},"action":{"tool","args":{}},"autonomy":"SUGGEST|APPROVE|AUTO|FULL","limits":{},"stopWhen":[]}',
  'If the request needs a tool that is not listed, reply exactly: {"unsupported": true, "reason": "..."}',
].join('\n');

const parseAiJson = (text: string): Record<string, any> | null => {
  const start = text.indexOf('{');
  const end = text.lastIndexOf('}');
  if (start === -1 || end === -1) return null;
  try {
    return JSON.parse(text.slice(start, end + 1));
  } catch {
    return null;
  }
};

/** Validates any draft against schema, catalogue, tool ceiling and org ceiling. */
export const validatePolicy = (raw: unknown, settings: OrgAiSettings): CompiledPolicy => {
  const parsed = PolicySchema.safeParse(raw);
  if (!parsed.success) {
    throw new PolicyValidationError(
      'Policy ka format theek nahi hai',
      parsed.error.issues.map((issue) => `${issue.path.join('.') || 'policy'}: ${issue.message}`)
    );
  }

  const policy = parsed.data;
  const warnings: string[] = [];
  const tool = findTool(policy.action.tool);
  if (!tool) {
    throw new PolicyValidationError(`Tool "${policy.action.tool}" catalogue me nahi hai`, [
      `available: ${TOOL_CATALOG.map((t) => t.name).join(', ')}`,
    ]);
  }

  if (policy.trigger.type === 'event' && !isKnownEvent(policy.trigger.event || '')) {
    throw new PolicyValidationError(`Event "${policy.trigger.event}" catalogue me nahi hai`);
  }
  if (
    policy.trigger.type === 'threshold' &&
    !(THRESHOLD_FIELDS as readonly string[]).includes(policy.trigger.field || '')
  ) {
    throw new PolicyValidationError(`Threshold field "${policy.trigger.field}" support nahi karta`);
  }

  if (!isWithinCeiling(policy.autonomy, tool.maxAutonomy)) {
    throw new PolicyValidationError(
      `"${tool.name}" ka level ${policy.autonomy} allowed nahi — sabse zyada ${tool.maxAutonomy} tak`,
      [`tool ceiling: ${tool.maxAutonomy}`]
    );
  }
  if (!isWithinCeiling(policy.autonomy, settings.autonomy_ceiling)) {
    throw new PolicyValidationError(
      `Org ka autonomy ceiling ${settings.autonomy_ceiling} hai, isliye ${policy.autonomy} allowed nahi`,
      [`ceiling: ${settings.autonomy_ceiling}`]
    );
  }

  if (tool.approvalAbovePaise && (policy.autonomy === 'AUTO' || policy.autonomy === 'FULL')) {
    warnings.push(
      `₹${(tool.approvalAbovePaise / 100).toLocaleString('en-IN')} se zyada amount par approval lagega`
    );
  }
  if (tool.kind === 'read' && policy.autonomy !== 'SUGGEST') {
    warnings.push('Ye read-only tool hai — action ka koi asar nahi hoga');
  }

  return { policy, warnings };
};

/** Full compile: deterministic first, AI second, validation always last. */
export const compilePolicy = async (
  text: string,
  settings: OrgAiSettings
): Promise<CompileResult> => {
  const draft = deterministicCompile(text);
  if (draft) {
    const compiled = validatePolicy(
      {
        name: draft.name,
        trigger: draft.trigger,
        scope: {},
        condition: draft.condition,
        action: { tool: draft.tool, args: { language: settings.default_language } },
        autonomy: draft.autonomy ?? settings.autonomy_ceiling,
        limits: {},
        stopWhen: [],
      },
      settings
    );
    return { ...compiled, intentText: text, compiledBy: 'deterministic' };
  }

  const result = await AiOrchestrator.getInstance().generateText({
    prompt: `Owner ka niyam: "${text}"`,
    systemInstruction: AI_SYSTEM_INSTRUCTION,
    temperature: 0.1,
    maxTokens: 700,
  });

  const json = parseAiJson(result.text);
  if (!json || json.unsupported) {
    throw new PolicyValidationError('Main ye niyam theek se samajh nahi paya — thoda saaf likhein', [
      json?.reason || 'Try: "har Somwar subah 9 baje bakaya fees ka reminder bhejo"',
    ]);
  }

  const compiled = validatePolicy(json, settings);
  return { ...compiled, intentText: text, compiledBy: 'ai' };
};

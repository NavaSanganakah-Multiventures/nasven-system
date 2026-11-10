/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * AI Copilot — tool registry
 *
 * One list that both the model planner and the deterministic intents dispatch
 * through. Every tool is a read: writes (policy draft, approvals) stay on the
 * deterministic path so a model can never trigger one by itself (Rule 14 §5).
 */

import { CopilotToolResult, CopilotTools } from './ai-copilot.tools';

export interface CopilotToolDef {
  name: string;
  description: string;
  kind: 'read';
  run: (orgId: string, args: Record<string, any>) => Promise<CopilotToolResult>;
}

export const COPILOT_TOOL_DEFS: CopilotToolDef[] = [
  {
    name: 'books.list_overdue_invoices',
    description:
      'Bakaya (overdue) invoices ki list, kul bakaya rakam aur customer ke naam. Jab bhi sawal paise, fees, bill ya bakaya ke baare me ho.',
    kind: 'read',
    run: (orgId) => CopilotTools.getOverdueInvoices(orgId),
  },
  {
    name: 'lms.list_absentees',
    description:
      'Aaj absent vidyarthiyon ki list, class, parent ka naam aur phone. Jab bhi sawal attendance, absent, chhutti ya gayab bachchon ke baare me ho.',
    kind: 'read',
    run: (orgId) => CopilotTools.getTodayAbsentees(orgId),
  },
  {
    name: 'desk.list_tickets',
    description:
      'Open support tickets, unki priority aur SLA. Jab bhi sawal complaint, shikayat, ticket ya support ke baare me ho.',
    kind: 'read',
    run: (orgId) => CopilotTools.getOpenTickets(orgId),
  },
  {
    name: 'crm.pipeline_summary',
    description:
      'CRM deals ka pipeline summary — stage ke hisaab se ginti aur rakam. Jab bhi sawal sales, lead, deal ya pipeline ke baare me ho.',
    kind: 'read',
    run: (orgId) => CopilotTools.getDealsPipeline(orgId),
  },
];

export const findCopilotTool = (name: string): CopilotToolDef | undefined =>
  COPILOT_TOOL_DEFS.find((tool) => tool.name === name);

export const isCopilotTool = (name: string): boolean => !!findCopilotTool(name);

/** Catalogue block for the planner prompt — generated, never hand-maintained. */
export const toolCatalogueForPrompt = (): string =>
  COPILOT_TOOL_DEFS.map((tool) => `- ${tool.name}: ${tool.description}`).join('\n');

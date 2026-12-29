/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Cowork usage tracking (migration 0093) — append-only event ledger written
 * best-effort from every cowork service path (failures here must NEVER
 * break a user request), plus own-usage and admin-overview aggregates.
 */

import { db } from '../../core/db/pool';
import { logger } from '../../core/observability/logger';
import { isAssistantMessage } from './cowork-reply-text';

export const USAGE_EVENT_TYPES = [
  'conversation_created',
  'conversation_deleted',
  'message_sent',
  'message_streamed',
  'run_failed',
  'schedule_fired',
  'schedule_run_now',
  'agent_created',
  'skill_created',
  'skill_toggled',
  'connector_connected',
  'connector_disconnected',
  'connector_org_saved',
  'invoice_listed',
  'connector_write_requested',
  'connector_write_allowed',
  'connector_write_denied',
  'connector_write_executed',
  'ai_provider_saved',
  'ai_provider_deleted',
  'ai_provider_tested',
  'integration_tested',
  'document_attached',
] as const;

export type UsageEventType = (typeof USAGE_EVENT_TYPES)[number];

export interface UsageEntry {
  userId: string;
  eventType: UsageEventType;
  conversationId?: string | null;
  agentId?: string | null;
  graphId?: string | null;
  tokensIn?: number | null;
  tokensOut?: number | null;
  latencyMs?: number | null;
  metadata?: Record<string, unknown> | null;
}

/** Best-effort insert: analytics must never break the request path. */
export async function recordUsage(entry: UsageEntry): Promise<void> {
  try {
    await db.query(
      `INSERT INTO cowork_usage_events
         (user_id, conversation_id, agent_id, event_type, graph_id, tokens_in, tokens_out, latency_ms, metadata)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9::jsonb)`,
      [
        entry.userId,
        entry.conversationId ?? null,
        entry.agentId ?? null,
        entry.eventType,
        entry.graphId ?? null,
        entry.tokensIn ?? null,
        entry.tokensOut ?? null,
        entry.latencyMs ?? null,
        entry.metadata ? JSON.stringify(entry.metadata) : null,
      ]
    );
  } catch (err) {
    logger.warn('cowork_usage_record_failed', {
      event_type: entry.eventType,
      error: err instanceof Error ? err.message : 'unknown error',
    });
  }
}

// Only the final single-call chat graph reply is attributed, not raw model
// callbacks, prior history, or partial/multi-call skill-agent totals.
export const CHAT_REPLY_USAGE_SCOPE = 'chat_reply_model';

// Match the dispatch before reading counters; unrelated callbacks or history
// cannot erase or supply usage for this run.
export function isCurrentChatUsageMessage(message: unknown, runRef?: string): boolean {
  if (!runRef || !isAssistantMessage(message)) return false;
  const metadata = (message as { response_metadata?: Record<string, unknown> }).response_metadata;
  return metadata?.nasven_usage_scope === CHAT_REPLY_USAGE_SCOPE && metadata?.nasven_usage_run === runRef;
}

export function extractUsageFromMessages(messages: unknown[], runRef?: string): { tokensIn: number | null; tokensOut: number | null } {
  const unknown = { tokensIn: null, tokensOut: null };
  if (!runRef || !Array.isArray(messages)) return unknown;
  for (let i = messages.length - 1; i >= 0; i--) {
    if (!isCurrentChatUsageMessage(messages[i], runRef)) continue;
    const m = messages[i] as { usage_metadata?: Record<string, unknown> };
    const input = m.usage_metadata?.input_tokens, output = m.usage_metadata?.output_tokens;
    const valid = (v: unknown): v is number => typeof v === 'number' && Number.isInteger(v) && v >= 0 && v <= 2_147_483_647;
    return valid(input) && valid(output) && valid(m.usage_metadata?.total_tokens)
      ? { tokensIn: input, tokensOut: output } : unknown;
  }
  return unknown;
}

export interface UsageTotals {
  events: number;
  conversationsCreated: number;
  messagesSent: number;
  messagesStreamed: number;
  runsFailed: number;
  schedulesFired: number;
  runNow: number;
  agentsCreated: number;
  skillsCreated: number;
  skillToggles: number;
  connectorsConnected: number;
  invoicesListed: number;
  aiProvidersSaved: number;
  aiProvidersDeleted: number;
  aiProvidersTested: number;
  tokensIn: number;
  tokensOut: number;
  unknownUsageRuns: number;
}

export interface UsageDay {
  date: string;
  messages: number;
  tokensOut: number;
}

const REPORTED_USAGE = `event_type IN ('message_sent', 'message_streamed') AND
    metadata->>'usageScope' = '${CHAT_REPLY_USAGE_SCOPE}' AND tokens_in IS NOT NULL AND tokens_out IS NOT NULL`;

const TOTALS_SELECT = `
  SELECT
    COUNT(*)::int AS events,
    COUNT(*) FILTER (WHERE event_type = 'conversation_created')::int AS conversations_created,
    COUNT(*) FILTER (WHERE event_type = 'message_sent')::int AS messages_sent,
    COUNT(*) FILTER (WHERE event_type = 'message_streamed')::int AS messages_streamed,
    COUNT(*) FILTER (WHERE event_type = 'run_failed')::int AS runs_failed,
    COUNT(*) FILTER (WHERE event_type = 'schedule_fired')::int AS schedules_fired,
    COUNT(*) FILTER (WHERE event_type = 'schedule_run_now')::int AS run_now,
    COUNT(*) FILTER (WHERE event_type = 'agent_created')::int AS agents_created,
    COUNT(*) FILTER (WHERE event_type = 'skill_created')::int AS skills_created,
    COUNT(*) FILTER (WHERE event_type = 'skill_toggled')::int AS skill_toggles,
    COUNT(*) FILTER (WHERE event_type = 'connector_connected')::int AS connectors_connected,
    COUNT(*) FILTER (WHERE event_type = 'invoice_listed')::int AS invoices_listed,
    COUNT(*) FILTER (WHERE event_type = 'ai_provider_saved')::int AS ai_providers_saved,
    COUNT(*) FILTER (WHERE event_type = 'ai_provider_deleted')::int AS ai_providers_deleted,
    COUNT(*) FILTER (WHERE event_type = 'ai_provider_tested')::int AS ai_providers_tested,
    COALESCE(SUM(tokens_in) FILTER (WHERE ${REPORTED_USAGE}), 0)::double precision AS tokens_in,
    COALESCE(SUM(tokens_out) FILTER (WHERE ${REPORTED_USAGE}), 0)::double precision AS tokens_out,
    COUNT(*) FILTER (WHERE event_type IN ('message_sent', 'message_streamed') AND
      NOT COALESCE((${REPORTED_USAGE}), FALSE))::int AS unknown_usage_runs
  FROM cowork_usage_events
  WHERE created_at >= CURRENT_TIMESTAMP - ($1 || ' days')::interval`;

function totalsSql(scoped: boolean): string {
  return scoped ? `${TOTALS_SELECT} AND user_id = $2` : TOTALS_SELECT;
}

function mapTotals(row: Record<string, unknown> | undefined): UsageTotals {
  const n = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? v : 0);
  return {
    events: n(row?.events),
    conversationsCreated: n(row?.conversations_created),
    messagesSent: n(row?.messages_sent),
    messagesStreamed: n(row?.messages_streamed),
    runsFailed: n(row?.runs_failed),
    schedulesFired: n(row?.schedules_fired),
    runNow: n(row?.run_now),
    agentsCreated: n(row?.agents_created),
    skillsCreated: n(row?.skills_created),
    skillToggles: n(row?.skill_toggles),
    connectorsConnected: n(row?.connectors_connected),
    invoicesListed: n(row?.invoices_listed),
    aiProvidersSaved: n(row?.ai_providers_saved),
    aiProvidersDeleted: n(row?.ai_providers_deleted),
    aiProvidersTested: n(row?.ai_providers_tested),
    tokensIn: n(row?.tokens_in),
    tokensOut: n(row?.tokens_out),
    unknownUsageRuns: n(row?.unknown_usage_runs),
  };
}

const DAILY_SELECT = `
  SELECT to_char(date_trunc('day', created_at), 'YYYY-MM-DD') AS date,
         COUNT(*) FILTER (WHERE event_type IN ('message_sent', 'message_streamed'))::int AS messages,
         COALESCE(SUM(tokens_out) FILTER (WHERE ${REPORTED_USAGE}), 0)::double precision AS tokens_out
  FROM cowork_usage_events
  WHERE created_at >= CURRENT_TIMESTAMP - ($1 || ' days')::interval`;

function dailySql(scoped: boolean): string {
  return scoped
    ? `${DAILY_SELECT} AND user_id = $2 GROUP BY 1 ORDER BY 1`
    : `${DAILY_SELECT} GROUP BY 1 ORDER BY 1`;
}

export async function getMyUsage(
  userId: string,
  days: number
): Promise<{ days: number; totals: UsageTotals; daily: UsageDay[] }> {
  const totalsRows = await db.query<Record<string, unknown>>(totalsSql(true), [
    String(days),
    userId,
  ]);
  const dailyRows = (await db.query<UsageDay>(dailySql(true), [String(days), userId])).rows;
  return { days, totals: mapTotals(totalsRows.rows[0]), daily: dailyRows };
}

export async function getAdminOverview(days: number): Promise<{
  days: number;
  activeUsers: number;
  totals: UsageTotals;
  daily: UsageDay[];
  topUsers: Array<{ userId: string; events: number; messages: number; tokensOut: number }>;
}> {
  const totalsRows = await db.query<Record<string, unknown>>(totalsSql(false), [String(days)]);
  const dailyRows = (await db.query<UsageDay>(dailySql(false), [String(days)])).rows;
  const activeRows = await db.query<{ c: number }>(
    `SELECT COUNT(DISTINCT user_id)::int AS c FROM cowork_usage_events
     WHERE created_at >= CURRENT_TIMESTAMP - ($1 || ' days')::interval`,
    [String(days)]
  );
  const topRows = await db.query<{ user_id: string; events: number; messages: number; tokens_out: number }>(
    `SELECT user_id,
            COUNT(*)::int AS events,
            COUNT(*) FILTER (WHERE event_type IN ('message_sent', 'message_streamed'))::int AS messages,
            COALESCE(SUM(tokens_out) FILTER (WHERE ${REPORTED_USAGE}), 0)::double precision AS tokens_out
     FROM cowork_usage_events
     WHERE created_at >= CURRENT_TIMESTAMP - ($1 || ' days')::interval
     GROUP BY user_id ORDER BY events DESC LIMIT 20`,
    [String(days)]
  );
  return {
    days,
    activeUsers: activeRows.rows[0]?.c ?? 0,
    totals: mapTotals(totalsRows.rows[0]),
    daily: dailyRows,
    topUsers: topRows.rows.map((r) => ({
      userId: r.user_id,
      events: r.events,
      messages: r.messages,
      tokensOut: r.tokens_out,
    })),
  };
}

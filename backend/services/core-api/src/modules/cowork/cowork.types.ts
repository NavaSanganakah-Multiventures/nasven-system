/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Cowork workspace shared types + error (migration 0089/0090).
 */

export class CoworkError extends Error {
  status: number;
  code: string;
  constructor(status: number, code: string, message: string) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

export interface CoworkAgentRow {
  id: string;
  user_id: string;
  name: string;
  description: string;
  skills: string[];
  graph_id: string;
  source: string;
  created_at: string | Date;
  updated_at: string | Date;
}

export interface CoworkSkillRow {
  id: string;
  user_id: string | null;
  name: string;
  description: string;
  instructions: string | null;
  source: string;
  enabled: boolean;
  created_at: string | Date;
  updated_at: string | Date;
}

export interface CoworkScheduleRow {
  id: string;
  user_id: string;
  name: string;
  prompt: string;
  cron_expr: string;
  enabled: boolean;
  last_run_at: string | Date | null;
  created_at: string | Date;
  updated_at: string | Date;
}

export interface CoworkKbRow {
  id: string;
  user_id: string;
  name: string;
  created_at: string | Date;
  updated_at: string | Date;
}

export interface CoworkKbDocumentRow {
  id: string;
  kb_id: string;
  user_id: string;
  title: string;
  body: string;
  source?: string;
  source_ref?: string | null;
  created_at: string | Date;
}

export interface CoworkMcpServerRow {
  id: string;
  user_id: string;
  name: string;
  transport: string;
  url: string;
  auth_header_name: string | null;
  auth_value_encrypted: string | null;
  enabled: boolean;
  last_status: string | null;
  last_checked_at: string | Date | null;
  oauth_client_id: string | null;
  oauth_client_secret_encrypted: string | null;
  oauth_access_token_encrypted: string | null;
  oauth_refresh_token_encrypted: string | null;
  oauth_expires_at: string | Date | null;
  oauth_token_endpoint: string | null;
  oauth_scope: string | null;
  oauth_pkce_verifier_encrypted: string | null;
  created_at: string | Date;
  updated_at: string | Date;
}

export interface CoworkCustomApiRow {
  id: string;
  user_id: string;
  name: string;
  base_url: string;
  http_method: string;
  auth_type: string;
  auth_key_name: string | null;
  auth_value_encrypted: string | null;
  documents_path: string;
  enabled: boolean;
  last_status: string | null;
  last_checked_at: string | Date | null;
  created_at: string | Date;
  updated_at: string | Date;
}

export interface CoworkKbWithDocs extends CoworkKbRow {
  documents: CoworkKbDocumentRow[];
}

/** Per-message @-mention resolved server-side into chat context. */
export interface ChatMention {
  type: 'kb' | 'connector' | 'mcp';
  id?: string;
  provider?: string;
  organizationId?: string;
  toolName?: string;
  args?: Record<string, unknown>;
}

export interface CoworkConversationRow {
  id: string;
  user_id: string;
  agent_id: string | null;
  graph_id: string;
  langgraph_thread_id: string | null;
  title: string;
  created_at: string | Date;
  updated_at: string | Date;
}

export interface ExportableSkill {
  id: string;
  name: string;
  description: string;
  instructions: string | null;
  enabled: boolean;
  source: string;
}

export const DEFAULT_CONVERSATION_TITLE = 'नवीन वार्तालाप';
export const VALID_GRAPHS = ['chat_agent', 'skill_agent'] as const;

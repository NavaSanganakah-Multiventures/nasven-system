/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * AI Copilot — shared types for the admin view and its parts
 */

export interface CopilotMessage {
  id?: string;
  role: 'user' | 'assistant' | 'system';
  content: string;
  tool_calls?: any[];
  tool_results?: any;
  created_at?: string;
}

export interface CopilotConversation {
  id: string;
  title: string;
  updated_at: string;
}

export interface AiCopilotViewProps {
  token: string | null;
}

/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Typed Client API Interface for AI Staff Copilot
 */

import { adminFetch } from './admin-api';

const BASE_URL = '/api/v1/ai-staff';

export interface AiCopilotMessage {
  id?: string;
  role: 'user' | 'assistant' | 'system';
  content: string;
  tool_calls?: unknown[];
  tool_results?: unknown;
  created_at?: string;
}

export interface AiCopilotConversation {
  id: string;
  title: string;
  updated_at: string;
}

export const COPILOT_QUICK_PROMPTS = [
  { label: 'Overdue Invoices', prompt: 'Overdue invoices dikhao aur kul bakaya batao' },
  { label: 'Today Absentees', prompt: 'Aaj kitne vidyarthi absent hain unki list nikalo' },
  { label: 'Open Support Tickets', prompt: 'Open support tickets ki priority aur SLA dikhao' },
  { label: 'Active Pipeline Deals', prompt: 'Active CRM deals aur pipeline summary dikhao' },
  { label: 'Automate Fee Reminder', prompt: 'Har Somwar subah 9 baje bakaya fees ka reminder bhejo' },
] as const;

export const aiStaffApi = {
  async listConversations(
    token: string
  ): Promise<{ success: boolean; data?: { conversations: AiCopilotConversation[] } }> {
    const res = await adminFetch(`${BASE_URL}/conversations`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    return res.json();
  },

  async getConversation(
    token: string,
    convId: string
  ): Promise<{ success: boolean; data?: { messages: AiCopilotMessage[] } }> {
    const res = await adminFetch(`${BASE_URL}/conversations/${encodeURIComponent(convId)}`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    return res.json();
  },

  async sendChat(
    token: string,
    payload: { message: string; conversationId?: string }
  ): Promise<{
    success: boolean;
    data?: {
      reply: string;
      conversationId: string;
      toolsCalled?: unknown[];
      uiData?: unknown;
    };
    error?: { message?: string };
  }> {
    const res = await adminFetch(`${BASE_URL}/chat`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(payload),
    });
    return res.json();
  },

  async deleteConversation(token: string, convId: string): Promise<void> {
    await adminFetch(`${BASE_URL}/conversations/${encodeURIComponent(convId)}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${token}` },
    });
  },
};

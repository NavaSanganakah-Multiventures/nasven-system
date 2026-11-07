/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Typed Client API Interface for Custom Integrations & Webhooks Engine
 */

const BASE_URL = '/api/v1/integrations';

export interface ApiKeyItem {
  id: string;
  org_id: string;
  name: string;
  key_prefix: string;
  scopes: string[];
  is_active: boolean;
  last_used_at: string | null;
  expires_at: string | null;
  created_at: string;
}

export interface WebhookItem {
  id: string;
  org_id: string;
  target_url: string;
  events: string[];
  secret: string;
  is_active: boolean;
  created_at: string;
}

export interface WebhookLogItem {
  id: string;
  org_id: string;
  webhook_id: string;
  event: string;
  delivery_id: string;
  status_code: number;
  duration_ms: number;
  error: string | null;
  created_at: string;
}

export const integrationsApi = {
  async listApiKeys(token: string): Promise<{ success: boolean; data?: { total: number; keys: ApiKeyItem[] } }> {
    try {
      const res = await fetch(`${BASE_URL}/api-keys`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      return await res.json();
    } catch {
      return { success: false };
    }
  },

  async createApiKey(
    token: string,
    data: { name: string; scopes: string[]; expiresInDays?: number }
  ): Promise<{ success: boolean; data?: { apiKey: ApiKeyItem; rawApiKey: string }; error?: string }> {
    try {
      const res = await fetch(`${BASE_URL}/api-keys`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(data),
      });
      return await res.json();
    } catch (err: any) {
      return { success: false, error: err.message };
    }
  },

  async revokeApiKey(token: string, keyId: string): Promise<{ success: boolean; message?: string }> {
    try {
      const res = await fetch(`${BASE_URL}/api-keys/${keyId}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      });
      return await res.json();
    } catch {
      return { success: false };
    }
  },

  async listWebhooks(token: string): Promise<{ success: boolean; data?: { total: number; webhooks: WebhookItem[] } }> {
    try {
      const res = await fetch(`${BASE_URL}/webhooks`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      return await res.json();
    } catch {
      return { success: false };
    }
  },

  async createWebhook(
    token: string,
    data: { targetUrl: string; events: string[]; secret?: string }
  ): Promise<{ success: boolean; data?: { webhook: WebhookItem }; error?: string }> {
    try {
      const res = await fetch(`${BASE_URL}/webhooks`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(data),
      });
      return await res.json();
    } catch (err: any) {
      return { success: false, error: err.message };
    }
  },

  async testWebhook(
    token: string,
    webhookId: string
  ): Promise<{ success: boolean; data?: { statusCode: number; statusText: string; deliveryId: string } }> {
    try {
      const res = await fetch(`${BASE_URL}/webhooks/${webhookId}/test`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
      });
      return await res.json();
    } catch {
      return { success: false };
    }
  },

  async deleteWebhook(token: string, webhookId: string): Promise<{ success: boolean }> {
    try {
      const res = await fetch(`${BASE_URL}/webhooks/${webhookId}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      });
      return await res.json();
    } catch {
      return { success: false };
    }
  },

  async listWebhookLogs(
    token: string,
    limit = 20
  ): Promise<{ success: boolean; data?: { total: number; logs: WebhookLogItem[] } }> {
    try {
      const res = await fetch(`${BASE_URL}/webhooks/logs?limit=${limit}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      return await res.json();
    } catch {
      return { success: false };
    }
  },
};


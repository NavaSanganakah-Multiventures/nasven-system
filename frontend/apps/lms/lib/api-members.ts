// LMS member management APIs — org-scoped /auth/users endpoints.
// Used by the LMS "सदस्य प्रबंधन" view (OWNER/ADMIN/MANAGER).

import { withRefresh, parseResult, networkError } from './api-client';

export interface LmsMember {
  id: string;
  email: string;
  fullName: string;
  role: string;
  joinedAt: string | null;
}

export const memberAPI = {
  getMembers: async () => {
    try {
      const res = await withRefresh('/auth/users');
      const result = await parseResult(res, 'सदस्य सूची लोड नहीं हुई।');
      if (result.success) {
        const rows = result.data?.members || [];
        return {
          success: true,
          data: rows.map((m: any): LmsMember => ({
            id: String(m.id ?? m.user_id ?? ''),
            email: m.email || '',
            fullName: m.full_name || m.fullName || '',
            role: m.role || 'MEMBER',
            joinedAt: m.joined_at || null,
          })),
        };
      }
      return result;
    } catch {
      return networkError();
    }
  },

  createMember: async (data: { email: string; fullName: string; role: string; password: string }) => {
    try {
      const res = await withRefresh('/auth/users', {
        method: 'POST',
        body: JSON.stringify({
          email: data.email,
          fullName: data.fullName,
          role: data.role,
          password: data.password,
        }),
      });
      return parseResult(res, 'सदस्य नहीं बन सका।');
    } catch {
      return networkError();
    }
  },

  deleteMember: async (userId: string) => {
    try {
      const res = await withRefresh(`/auth/users/${userId}`, { method: 'DELETE' });
      return parseResult(res, 'सदस्य हटाया नहीं जा सका।');
    } catch {
      return networkError();
    }
  },
};
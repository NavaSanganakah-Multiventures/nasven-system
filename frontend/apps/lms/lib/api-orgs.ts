// Multi-Org SaaS APIs — self-service organization registration,
// membership listing and verified active-org switching.

import {
  API_BASE_URL,
  OrgMembership,
  getStoredMemberships,
  setStoredMemberships,
  setStoredUser,
  setTokens,
  withRefresh,
  parseResult,
  networkError,
} from './api-client';

export const orgAPI = {
  /**
   * ENTERPRISE IDENTITY MODEL — an existing logged-in account creates a new
   * organization (and becomes its OWNER). No new user is created.
   */
  createOrg: async (data: {
    name: string;
    orgType: string;
    contactEmail?: string;
    contactPhone?: string;
  }) => {
    try {
      const res = await withRefresh('/auth/create-org', {
        method: 'POST',
        body: JSON.stringify(data),
      });
      const result = await parseResult(res, 'संस्था नहीं बन सकी।');
      if (result.success && result.data) {
        const tokens = result.data.tokens;
        if (tokens?.accessToken) {
          setTokens(tokens.accessToken);
          setStoredUser(result.data.user);
          const org = result.data.organization;
          const cached = getStoredMemberships() || [];
          setStoredMemberships([
            ...cached.map((m) => ({ ...m, isActiveOrg: false })),
            {
              orgId: org.orgId,
              orgName: org.name,
              orgType: org.orgType,
              role: 'OWNER',
              verificationStatus: org.verificationStatus || 'PENDING',
              isActiveOrg: true,
              joinedAt: new Date().toISOString(),
            },
          ]);
        }
        return { success: true, organization: result.data.organization };
      }
      return result;
    } catch {
      return networkError();
    }
  },

  /** Self-service school/gurukul/university registration (org + OWNER). */
  registerOrg: async (data: {
    name: string;
    orgType: string;
    ownerEmail: string;
    ownerName: string;
    ownerPassword: string;
    ownerPhone?: string;
    contactEmail?: string;
    contactPhone?: string;
  }) => {
    try {
      const res = await fetch(`${API_BASE_URL}/auth/register-org`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data),
      });
      const result = await parseResult(res, 'संस्था पंजीकरण विफल रहा।');
      if (result.success && result.data) {
        const tokens = result.data.tokens;
        if (tokens?.accessToken) {
          setTokens(tokens.accessToken, tokens.refreshToken);
          setStoredUser(result.data.user);
          const org = result.data.organization;
          setStoredMemberships([
            {
              orgId: org.orgId,
              orgName: org.name,
              orgType: org.orgType,
              role: 'OWNER',
              verificationStatus: org.verificationStatus || 'PENDING',
              isActiveOrg: true,
              joinedAt: new Date().toISOString(),
            },
          ]);
          return { success: true, token: tokens.accessToken, user: result.data.user, organization: org };
        }
        return { success: true, message: result.message, organization: result.data.organization };
      }
      return result;
    } catch {
      return networkError();
    }
  },

  /** Lists the user's memberships with the active-org flag. */
  myOrgs: async () => {
    try {
      const res = await withRefresh('/auth/my-orgs');
      const result = await parseResult(res, 'संस्थाओं की सूची लोड नहीं हुई।');
      if (result.success) {
        const rows: OrgMembership[] = result.data?.memberships || [];
        setStoredMemberships(rows);
        return { success: true, data: rows, activeOrgId: result.data?.activeOrgId || null };
      }
      return result;
    } catch {
      return networkError();
    }
  },

  /** Switches the active organization — returns a fresh access token. */
  switchOrg: async (orgId: string) => {
    try {
      const res = await withRefresh('/auth/switch-org', {
        method: 'POST',
        body: JSON.stringify({ orgId }),
      });
      const result = await parseResult(res, 'संस्था परिवर्तन विफल।');
      if (result.success && result.data?.accessToken) {
        setTokens(result.data.accessToken);
        const cached = getStoredMemberships() || [];
        setStoredMemberships(
          cached.map((m) => ({ ...m, isActiveOrg: m.orgId === orgId }))
        );
        return { success: true, data: result.data };
      }
      return result;
    } catch {
      return networkError();
    }
  },
};
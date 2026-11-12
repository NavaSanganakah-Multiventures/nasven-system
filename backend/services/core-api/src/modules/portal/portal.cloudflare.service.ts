/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Client Portal — Cloudflare Connector (Rule 16 §2.1, Rule 16 §3.5)
 *
 * Scoped API tokens only (Pages:Edit, DNS:Edit, D1:Edit). Never uses global
 * API keys. Tokens are received decrypted from PortalConnectionsService,
 * used in-memory for the outbound call, and never logged or serialized.
 */

const CF_API_BASE = 'https://api.cloudflare.com/client/v4';

export interface CloudflareTokenVerifyResult {
  valid: boolean;
  status: string;
  tokenId?: string;
  expiresAt?: string;
}

export interface CloudflareAccountSummary {
  id: string;
  name: string;
}

export interface CloudflarePagesProjectResult {
  name: string;
  subdomain: string;
  productionBranch: string;
  domains: string[];
  createdAt: string;
}

export interface CloudflareDomainResult {
  name: string;
  status: string;
}

export class PortalCloudflareService {
  private static async request<T = any>(
    apiToken: string,
    endpoint: string,
    init?: RequestInit
  ): Promise<T> {
    const cleanToken = (apiToken || '').trim();
    if (!cleanToken) {
      throw new Error('[PORTAL-CLOUDFLARE] Missing Cloudflare API token');
    }

    const res = await fetch(`${CF_API_BASE}${endpoint}`, {
      ...init,
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${cleanToken}`,
        ...(init?.headers || {}),
      },
    });

    const data = await res.json().catch(() => null);

    if (!res.ok) {
      const err = (data?.errors && data.errors[0]?.message) || `HTTP ${res.status}`;
      throw new Error(`[PORTAL-CLOUDFLARE] ${endpoint} failed: ${err}`);
    }

    return (data?.result ?? data) as T;
  }

  /**
   * Validates that the provided token is active and valid.
   */
  public static async verifyToken(apiToken: string): Promise<CloudflareTokenVerifyResult> {
    try {
      const result = await this.request<{ id: string; status: string; expires_on?: string }>(
        apiToken,
        '/user/tokens/verify'
      );
      return {
        valid: result.status === 'active',
        status: result.status,
        tokenId: result.id,
        expiresAt: result.expires_on,
      };
    } catch {
      return { valid: false, status: 'invalid' };
    }
  }

  /**
   * Lists accounts accessible by this token.
   */
  public static async listAccounts(apiToken: string): Promise<CloudflareAccountSummary[]> {
    const list = await this.request<Array<{ id: string; name: string }>>(
      apiToken,
      '/accounts?per_page=50'
    );
    return (list || []).map((acc) => ({ id: acc.id, name: acc.name }));
  }

  /**
   * Provisions a Cloudflare Pages project for static client deliverables.
   * If the project already exists, returns existing project details.
   */
  public static async createPagesProject(
    apiToken: string,
    accountId: string,
    projectName: string,
    productionBranch = 'main'
  ): Promise<CloudflarePagesProjectResult> {
    const cleanProject = projectName.trim().toLowerCase().replace(/[^a-z0-9-_]/g, '-');

    try {
      // Check if project exists first
      const existing = await this.request<{
        name: string;
        subdomain: string;
        production_branch: string;
        domains?: string[];
        created_on: string;
      }>(apiToken, `/accounts/${accountId}/pages/projects/${cleanProject}`);

      return {
        name: existing.name,
        subdomain: existing.subdomain || `${existing.name}.pages.dev`,
        productionBranch: existing.production_branch || productionBranch,
        domains: existing.domains || [],
        createdAt: existing.created_on || new Date().toISOString(),
      };
    } catch {
      // Create new Pages project
      const created = await this.request<{
        name: string;
        subdomain: string;
        production_branch: string;
        domains?: string[];
        created_on: string;
      }>(apiToken, `/accounts/${accountId}/pages/projects`, {
        method: 'POST',
        body: JSON.stringify({
          name: cleanProject,
          production_branch: productionBranch,
          build_config: {
            build_command: 'npm run build',
            destination_dir: 'out',
            root_dir: '',
          },
        }),
      });

      return {
        name: created.name,
        subdomain: created.subdomain || `${cleanProject}.pages.dev`,
        productionBranch: created.production_branch || productionBranch,
        domains: created.domains || [],
        createdAt: created.created_on || new Date().toISOString(),
      };
    }
  }

  /**
   * Binds a custom apex/subdomain to a Pages project.
   */
  public static async attachCustomDomain(
    apiToken: string,
    accountId: string,
    projectName: string,
    domain: string
  ): Promise<CloudflareDomainResult> {
    const cleanDomain = domain.trim().toLowerCase();
    try {
      const res = await this.request<{ name: string; status: string }>(
        apiToken,
        `/accounts/${accountId}/pages/projects/${projectName}/domains`,
        {
          method: 'POST',
          body: JSON.stringify({ name: cleanDomain }),
        }
      );
      return {
        name: res.name || cleanDomain,
        status: res.status || 'active',
      };
    } catch (err: any) {
      // If already attached, return as active
      if (err.message && err.message.includes('already exists')) {
        return { name: cleanDomain, status: 'active' };
      }
      throw err;
    }
  }
}

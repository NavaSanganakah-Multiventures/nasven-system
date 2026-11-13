/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Client Portal — GitHub Repositories & Actions Secrets Service (Rule 16)
 * Rule 12 (< 250 lines), Rule 15 (Observability)
 */

// eslint-disable-next-line @typescript-eslint/no-var-requires
const sodium = require('tweetsodium');

const GITHUB_API = 'https://api.github.com';

export interface GitHubRepoSummary {
  id: number;
  name: string;
  fullName: string;
  owner: string;
  isPrivate: boolean;
  defaultBranch: string;
  htmlUrl: string;
  description: string | null;
  updatedAt: string;
}

export interface GitHubSecretSummary {
  name: string;
  createdAt: string;
  updatedAt: string;
}

export interface GitHubCommitSummary {
  sha: string;
  message: string;
  author: string;
  date: string;
}

export class PortalGithubReposService {
  private static async call(token: string, path: string, init?: RequestInit): Promise<any> {
    const res = await fetch(`${GITHUB_API}${path}`, {
      ...init,
      headers: {
        Accept: 'application/vnd.github+json',
        Authorization: `Bearer ${token}`,
        'X-GitHub-Api-Version': '2022-11-28',
        ...(init?.headers || {}),
      },
    });

    if (res.status === 204) return null;

    const body = await res.json().catch(() => null);
    if (!res.ok) {
      const msg = body?.message || `GitHub error ${res.status}`;
      throw new Error(`[PORTAL-GITHUB-REPOS] ${path}: ${msg}`);
    }
    return body;
  }

  /**
   * Lists repositories accessible to this GitHub App installation.
   */
  public static async listRepositories(token: string): Promise<GitHubRepoSummary[]> {
    const data = await this.call(token, '/installation/repositories?per_page=100');
    const repos = data?.repositories || [];
    return repos.map((r: any) => ({
      id: r.id,
      name: r.name,
      fullName: r.full_name,
      owner: r.owner?.login || '',
      isPrivate: Boolean(r.private),
      defaultBranch: r.default_branch || 'main',
      htmlUrl: r.html_url,
      description: r.description || null,
      updatedAt: r.updated_at,
    }));
  }

  /**
   * Fetches recent commits from the repository's default branch.
   */
  public static async getCommits(
    token: string,
    owner: string,
    repo: string
  ): Promise<GitHubCommitSummary[]> {
    const data = await this.call(token, `/repos/${owner}/${repo}/commits?per_page=10`);
    if (!Array.isArray(data)) return [];
    return data.map((c: any) => ({
      sha: c.sha ? c.sha.slice(0, 7) : '',
      message: c.commit?.message?.split('\n')[0] || '',
      author: c.commit?.author?.name || c.author?.login || 'Developer',
      date: c.commit?.author?.date || '',
    }));
  }

  /**
   * Lists names of all configured GitHub Actions repository secrets.
   */
  public static async listSecrets(
    token: string,
    owner: string,
    repo: string
  ): Promise<GitHubSecretSummary[]> {
    const data = await this.call(token, `/repos/${owner}/${repo}/actions/secrets`);
    const secrets = data?.secrets || [];
    return secrets.map((s: any) => ({
      name: s.name,
      createdAt: s.created_at,
      updatedAt: s.updated_at,
    }));
  }

  /**
   * Encrypts and puts a secret directly into the repository using libsodium sealedbox.
   */
  public static async setSecret(
    token: string,
    owner: string,
    repo: string,
    secretName: string,
    secretValue: string
  ): Promise<boolean> {
    const cleanName = secretName.trim().toUpperCase();
    if (!cleanName || !secretValue) {
      throw new Error('[PORTAL-GITHUB-REPOS] Secret name and value are required');
    }

    // 1. Fetch repository public key for actions secrets
    const keyData = await this.call(token, `/repos/${owner}/${repo}/actions/secrets/public-key`);
    if (!keyData?.key || !keyData?.key_id) {
      throw new Error('[PORTAL-GITHUB-REPOS] Failed to fetch repository public key');
    }

    // 2. Encrypt value using libsodium sealed box
    const messageBytes = Buffer.from(secretValue);
    const keyBytes = Buffer.from(keyData.key, 'base64');
    const encryptedBytes = sodium.seal(messageBytes, keyBytes);
    const encryptedBase64 = Buffer.from(encryptedBytes).toString('base64');

    // 3. PUT encrypted secret into repository
    await this.call(token, `/repos/${owner}/${repo}/actions/secrets/${cleanName}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        encrypted_value: encryptedBase64,
        key_id: keyData.key_id,
      }),
    });

    return true;
  }

  /**
   * Deletes a secret from the repository.
   */
  public static async deleteSecret(
    token: string,
    owner: string,
    repo: string,
    secretName: string
  ): Promise<boolean> {
    await this.call(token, `/repos/${owner}/${repo}/actions/secrets/${secretName}`, {
      method: 'DELETE',
    });
    return true;
  }
}


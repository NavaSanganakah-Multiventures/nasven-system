/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * OAuth helpers for Cowork's additional connectors.
 */
import crypto from 'node:crypto';
import { env } from '../../core/config/env';
import { integrations } from '../../core/config/env.integrations';
import { CryptoEngine } from '../../core/security/crypto';
import { db } from '../../core/db/pool';
import { CoworkError } from './cowork.types';

export type MoreConnectorProvider =
  | 'gmail'
  | 'google_drive'
  | 'slack'
  | 'github'
  | 'notion'
  | 'zoho_mail'
  | 'zoho_projects';

export const MORE_CONNECTOR_PROVIDERS: MoreConnectorProvider[] = [
  'gmail',
  'google_drive',
  'slack',
  'github',
  'notion',
  'zoho_mail',
  'zoho_projects',
];

export interface MoreTokenBundle {
  accessToken: string;
  refreshToken?: string;
  expiresAt: Date;
  scopes?: string;
  externalId?: string;
}

interface ProviderConfig {
  id: MoreConnectorProvider;
  name: string;
  configured: () => boolean;
  authUrl: string;
  tokenUrl: string;
  scopes: string;
  clientId: () => string;
  clientSecret: () => string;
  redirectUri: () => string;
  extraAuthParams?: Record<string, string>;
  tokenAuth?: 'form' | 'basic';
}

function redirectUri(provider: string, configured: string): string {
  return configured || `${env.API_PUBLIC_URL}/api/v1/cowork/connectors/${provider}/callback`;
}

const PROVIDERS: Record<MoreConnectorProvider, ProviderConfig> = {
  gmail: {
    id: 'gmail',
    name: 'Gmail',
    configured: () => Boolean(integrations.googleOAuthClientId() && integrations.googleOAuthClientSecret()),
    authUrl: 'https://accounts.google.com/o/oauth2/v2/auth',
    tokenUrl: 'https://oauth2.googleapis.com/token',
    scopes: 'https://www.googleapis.com/auth/gmail.readonly',
    clientId: () => integrations.googleOAuthClientId(),
    clientSecret: () => integrations.googleOAuthClientSecret(),
    redirectUri: () => redirectUri('gmail', integrations.coworkGmailRedirectUri()),
    extraAuthParams: { access_type: 'offline', prompt: 'consent' },
  },
  google_drive: {
    id: 'google_drive',
    name: 'Google Drive',
    configured: () => Boolean(integrations.googleOAuthClientId() && integrations.googleOAuthClientSecret()),
    authUrl: 'https://accounts.google.com/o/oauth2/v2/auth',
    tokenUrl: 'https://oauth2.googleapis.com/token',
    scopes: 'https://www.googleapis.com/auth/drive.readonly',
    clientId: () => integrations.googleOAuthClientId(),
    clientSecret: () => integrations.googleOAuthClientSecret(),
    redirectUri: () => redirectUri('google_drive', integrations.coworkGoogleDriveRedirectUri()),
    extraAuthParams: { access_type: 'offline', prompt: 'consent' },
  },
  slack: {
    id: 'slack',
    name: 'Slack',
    configured: () => Boolean(integrations.slackClientId() && integrations.slackClientSecret()),
    authUrl: 'https://slack.com/oauth/v2/authorize',
    tokenUrl: 'https://slack.com/api/oauth.v2.access',
    scopes: 'channels:history,channels:read,files:read,users:read',
    clientId: () => integrations.slackClientId(),
    clientSecret: () => integrations.slackClientSecret(),
    redirectUri: () => redirectUri('slack', integrations.slackRedirectUri()),
  },
  github: {
    id: 'github',
    name: 'GitHub',
    configured: () => Boolean(integrations.githubOAuthClientId() && integrations.githubOAuthClientSecret()),
    authUrl: 'https://github.com/login/oauth/authorize',
    tokenUrl: 'https://github.com/login/oauth/access_token',
    // workflow scope: trigger/manage GitHub Actions (dispatches are
    // approval-gated in Cowork). Re-consent required for existing grants.
    scopes: 'repo,workflow,read:user',
    clientId: () => integrations.githubOAuthClientId(),
    clientSecret: () => integrations.githubOAuthClientSecret(),
    redirectUri: () => redirectUri('github', integrations.githubOAuthRedirectUri()),
  },
  notion: {
    id: 'notion',
    name: 'Notion',
    configured: () => Boolean(integrations.notionClientId() && integrations.notionClientSecret()),
    authUrl: 'https://api.notion.com/v1/oauth/authorize',
    tokenUrl: 'https://api.notion.com/v1/oauth/token',
    scopes: '',
    clientId: () => integrations.notionClientId(),
    clientSecret: () => integrations.notionClientSecret(),
    redirectUri: () => redirectUri('notion', integrations.notionRedirectUri()),
    tokenAuth: 'basic',
  },
  zoho_mail: {
    id: 'zoho_mail',
    name: 'Zoho Mail',
    configured: () => Boolean(integrations.zohoMailClientId() && integrations.zohoMailClientSecret()),
    authUrl: 'https://accounts.zoho.in/oauth/v2/auth',
    tokenUrl: 'https://accounts.zoho.in/oauth/v2/token',
    scopes: 'ZohoMail.accounts.READ,ZohoMail.messages.READ',
    clientId: () => integrations.zohoMailClientId(),
    clientSecret: () => integrations.zohoMailClientSecret(),
    redirectUri: () => redirectUri('zoho_mail', integrations.zohoMailRedirectUri()),
    extraAuthParams: { access_type: 'offline' },
  },
  zoho_projects: {
    id: 'zoho_projects',
    name: 'Zoho Projects',
    configured: () => Boolean(integrations.zohoProjectsClientId() && integrations.zohoProjectsClientSecret()),
    authUrl: 'https://accounts.zoho.in/oauth/v2/auth',
    tokenUrl: 'https://accounts.zoho.in/oauth/v2/token',
    scopes: 'ZohoProjects.portals.READ,ZohoProjects.projects.READ',
    clientId: () => integrations.zohoProjectsClientId(),
    clientSecret: () => integrations.zohoProjectsClientSecret(),
    redirectUri: () => redirectUri('zoho_projects', integrations.zohoProjectsRedirectUri()),
    extraAuthParams: { access_type: 'offline' },
  },
};

export function moreConnectorConfigured(provider: MoreConnectorProvider): boolean {
  return PROVIDERS[provider].configured();
}

export function moreConnectorName(provider: MoreConnectorProvider): string {
  return PROVIDERS[provider].name;
}

export async function createMoreConnectorState(userId: string, provider: MoreConnectorProvider): Promise<string> {
  await db.query('DELETE FROM cowork_oauth_states WHERE user_id = $1 AND provider = $2', [userId, provider]);
  const raw = crypto.randomBytes(32).toString('hex');
  await db.query(
    `INSERT INTO cowork_oauth_states (state_hash, user_id, provider, expires_at)
     VALUES ($1, $2, $3, CURRENT_TIMESTAMP + INTERVAL '10 minutes')`,
    [CryptoEngine.sha256(raw), userId, provider]
  );
  return raw;
}

export async function consumeMoreConnectorState(rawState: string | undefined, provider: MoreConnectorProvider): Promise<string | null> {
  if (!rawState) return null;
  const rows = await db.query<{ user_id: string }>(
    `DELETE FROM cowork_oauth_states
     WHERE state_hash = $1 AND provider = $2 AND expires_at > CURRENT_TIMESTAMP RETURNING user_id`,
    [CryptoEngine.sha256(rawState), provider]
  );
  return rows.rows[0]?.user_id ?? null;
}

export function buildMoreConnectorAuthorizeUrl(provider: MoreConnectorProvider, state: string): string {
  const cfg = PROVIDERS[provider];
  const params = new URLSearchParams({ client_id: cfg.clientId(), redirect_uri: cfg.redirectUri(), state, response_type: 'code' });
  if (cfg.scopes) params.set('scope', cfg.scopes);
  for (const [k, v] of Object.entries(cfg.extraAuthParams ?? {})) params.set(k, v);
  if (provider === 'notion') params.set('owner', 'user');
  return `${cfg.authUrl}?${params.toString()}`;
}

async function tokenRequest(provider: MoreConnectorProvider, form: URLSearchParams, extraHeaders: Record<string, string> = {}): Promise<Record<string, unknown>> {
  const cfg = PROVIDERS[provider];
  const headers: Record<string, string> = { 'Content-Type': 'application/x-www-form-urlencoded', ...extraHeaders };
  if (cfg.tokenAuth === 'basic') {
    headers.Authorization = `Basic ${Buffer.from(`${cfg.clientId()}:${cfg.clientSecret()}`).toString('base64')}`;
  }
  let res: Response;
  try {
    res = await fetch(cfg.tokenUrl, { method: 'POST', redirect: 'error', headers, body: form, signal: AbortSignal.timeout(15000) });
  } catch {
    throw new CoworkError(502, 'CONNECTOR_UPSTREAM_ERROR', `${cfg.name} se sampark nahi ho paya`);
  }
  const data = (await res.json().catch(() => null)) as Record<string, unknown> | null;
  if (!res.ok || !data?.access_token) {
    throw new CoworkError(502, 'CONNECTOR_UPSTREAM_ERROR', String(data?.error_description || data?.error || `${cfg.name} token exchange failed`));
  }
  return data;
}

export async function exchangeMoreConnectorCode(provider: MoreConnectorProvider, code: string): Promise<MoreTokenBundle> {
  const cfg = PROVIDERS[provider];
  const form = new URLSearchParams({ grant_type: 'authorization_code', code, redirect_uri: cfg.redirectUri() });
  if (cfg.tokenAuth !== 'basic') {
    form.set('client_id', cfg.clientId());
    form.set('client_secret', cfg.clientSecret());
  }
  const data = await tokenRequest(provider, form, provider === 'github' ? { Accept: 'application/json' } : {});
  const rawExpiresIn = Number(data.expires_in);
  const expiresIn = Number.isFinite(rawExpiresIn) && rawExpiresIn > 0 ? rawExpiresIn : 10 * 365 * 24 * 3600;
  return {
    accessToken: String(data.access_token),
    refreshToken: typeof data.refresh_token === 'string' ? data.refresh_token : undefined,
    expiresAt: new Date(Date.now() + Math.max(300, expiresIn) * 1000),
    scopes: typeof data.scope === 'string' ? data.scope : (typeof data.scopes === 'string' ? data.scopes : undefined),
    externalId: typeof data.team_id === 'string' ? data.team_id : (typeof (data.owner as any)?.id === 'string' ? String((data.owner as any).id) : undefined),
  };
}

export async function refreshMoreConnectorToken(provider: MoreConnectorProvider, refreshToken: string): Promise<MoreTokenBundle> {
  const cfg = PROVIDERS[provider];
  if (provider === 'github' || provider === 'notion') {
    throw new CoworkError(409, 'NOT_SUPPORTED', `${cfg.name} refresh supported nahi hai`);
  }
  const form = new URLSearchParams({ grant_type: 'refresh_token', refresh_token: refreshToken });
  if (cfg.tokenAuth !== 'basic') {
    form.set('client_id', cfg.clientId());
    form.set('client_secret', cfg.clientSecret());
  }
  const data = await tokenRequest(provider, form, {});
  const rawExpiresIn = Number(data.expires_in);
  const expiresIn = Number.isFinite(rawExpiresIn) && rawExpiresIn > 0 ? rawExpiresIn : 3600;
  return {
    accessToken: String(data.access_token),
    refreshToken: typeof data.refresh_token === 'string' ? data.refresh_token : refreshToken,
    expiresAt: new Date(Date.now() + Math.max(300, expiresIn) * 1000),
    scopes: typeof data.scope === 'string' ? data.scope : undefined,
  };
}

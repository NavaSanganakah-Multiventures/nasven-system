/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Optional integration config (Rule 18: process.env access lives here).
 *
 * Everything in this file is optional: absent configuration disables the
 * integration and the product degrades gracefully (Jitsi link stays, push
 * stays in-app, telephony answers 503).
 */

export const integrations = {
  jitsiBaseUrl(): string {
    return (process.env.JITSI_BASE_URL || 'https://meet.jit.si').trim().replace(/\/+$/, '');
  },

  /** Cloudflare Workers AI (modules/ai adapter reads via these, Rule 18). */
  cloudflareAccountId(): string { return (process.env.CLOUDFLARE_ACCOUNT_ID || '').trim(); },
  cloudflareApiToken(): string { return (process.env.CLOUDFLARE_API_TOKEN || '').trim(); },
  cloudflareAiModel(): string { return (process.env.CLOUDFLARE_AI_MODEL || '').trim(); },

  /** AI provider credentials/config (adapters + capabilities read via here, Rule 18). */
  geminiApiKey(): string { return (process.env.GEMINI_API_KEY || '').trim(); },
  catalystProjectId(): string { return (process.env.CATALYST_PROJECT_ID || '').trim(); },
  catalystApiToken(): string { return (process.env.CATALYST_AI_TOKEN || '').trim(); },
  catalystListenPort(): string { return (process.env.X_ZOHO_CATALYST_LISTEN_PORT || '').trim(); },
  localAiEnabled(): boolean { return String(process.env.LOCAL_AI_ENABLED || '').trim().toLowerCase() === 'true'; },
  localAiBaseUrl(): string { return String(process.env.LOCAL_AI_BASE_URL || process.env.VISHTUTI_BASE_URL || '').trim(); },
  localAiModel(): string { return String(process.env.LOCAL_AI_MODEL || '').trim(); },
  localAiTimeoutMs(): string { return String(process.env.LOCAL_AI_TIMEOUT_MS || '').trim(); },
  // Deploy sets VISHTUTI_TOKEN (deploy-vps.yml); local dev may use the
  // LOCAL_AI_* name. Base URL already falls back — the token must too,
  // otherwise the local_ai probe goes out unauthenticated while chat
  // (Python side, VISHTUTI_TOKEN) works (H15).
  localAiToken(): string { return String(process.env.LOCAL_AI_TOKEN || process.env.VISHTUTI_TOKEN || '').trim(); },

  /** Cowork workspace (modules/cowork + langgraph_cowork service). */
  coworkLanggraphUrl(): string { return (process.env.COWORK_LANGGRAPH_URL || '').trim().replace(/\/+$/, ''); },
  coworkLanggraphSecret(): string { return (process.env.COWORK_LANGGRAPH_SECRET || '').trim(); },
  zohoBooksClientId(): string { return (process.env.ZOHO_BOOKS_CLIENT_ID || '').trim(); },
  zohoBooksClientSecret(): string { return (process.env.ZOHO_BOOKS_CLIENT_SECRET || '').trim(); },
  coworkZohoRedirectUri(): string { return (process.env.COWORK_ZOHO_REDIRECT_URI || '').trim(); },
  coworkFrontendUrl(): string { return (process.env.COWORK_FRONTEND_URL || '').trim().replace(/\/+$/, ''); },

  /** Cowork additional OAuth connectors (optional; absent config disables them). */
  googleOAuthClientId(): string { return (process.env.GOOGLE_OAUTH_CLIENT_ID || '').trim(); },
  googleOAuthClientSecret(): string { return (process.env.GOOGLE_OAUTH_CLIENT_SECRET || '').trim(); },
  googleOAuthRedirectUri(): string { return (process.env.COWORK_GOOGLE_REDIRECT_URI || '').trim(); },
  coworkGmailRedirectUri(): string { return (process.env.COWORK_GMAIL_REDIRECT_URI || '').trim(); },
  coworkGoogleDriveRedirectUri(): string { return (process.env.COWORK_GOOGLE_DRIVE_REDIRECT_URI || '').trim(); },
  slackClientId(): string { return (process.env.SLACK_CLIENT_ID || '').trim(); },
  slackClientSecret(): string { return (process.env.SLACK_CLIENT_SECRET || '').trim(); },
  slackRedirectUri(): string { return (process.env.COWORK_SLACK_REDIRECT_URI || '').trim(); },
  notionClientId(): string { return (process.env.NOTION_CLIENT_ID || '').trim(); },
  notionClientSecret(): string { return (process.env.NOTION_CLIENT_SECRET || '').trim(); },
  notionRedirectUri(): string { return (process.env.COWORK_NOTION_REDIRECT_URI || '').trim(); },
  githubOAuthClientId(): string { return (process.env.COWORK_GITHUB_CLIENT_ID || process.env.GITHUB_OAUTH_CLIENT_ID || '').trim(); },
  githubOAuthClientSecret(): string { return (process.env.COWORK_GITHUB_CLIENT_SECRET || process.env.GITHUB_OAUTH_CLIENT_SECRET || '').trim(); },
  githubOAuthRedirectUri(): string { return (process.env.COWORK_GITHUB_REDIRECT_URI || '').trim(); },
  zohoMailClientId(): string { return (process.env.ZOHO_MAIL_CLIENT_ID || '').trim(); },
  zohoMailClientSecret(): string { return (process.env.ZOHO_MAIL_CLIENT_SECRET || '').trim(); },
  zohoMailRedirectUri(): string { return (process.env.COWORK_ZOHO_MAIL_REDIRECT_URI || '').trim(); },
  zohoProjectsClientId(): string { return (process.env.ZOHO_PROJECTS_CLIENT_ID || '').trim(); },
  zohoProjectsClientSecret(): string { return (process.env.ZOHO_PROJECTS_CLIENT_SECRET || '').trim(); },
  zohoProjectsRedirectUri(): string { return (process.env.COWORK_ZOHO_PROJECTS_REDIRECT_URI || '').trim(); },
  /** Admin alert routing + webhook retry tuning (optional; absent = defaults). */
  adminEmail(): string { return (process.env.ADMIN_EMAIL || '').trim(); },
  /** Extra webhook attempts from env, capped at 5. 0 = no override. */
  webhookMaxAttempts(): number {
    const raw = Number((process.env.WEBHOOK_MAX_ATTEMPTS || '').trim());
    return Number.isFinite(raw) && raw > 0 ? Math.min(raw, 5) : 0;
  },

  /** Firebase service account for FCM push. Null = in-app notifications only. */
  firebaseServiceAccount(): { project_id: string; client_email: string; private_key: string } | null {
    const raw = (process.env.FIREBASE_SERVICE_ACCOUNT_JSON || '').trim();
    try {
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  },
};


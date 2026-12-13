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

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

  /** Asterisk ARI. Null = telephony disabled. */
  asteriskAri(): { url: string; username: string; password: string } | null {
    const url = (process.env.ASTERISK_ARI_URL || '').trim().replace(/\/+$/, '');
    const username = (process.env.ASTERISK_ARI_USERNAME || '').trim();
    const password = process.env.ASTERISK_ARI_PASSWORD || '';
    if (!url || !username || !password) return null;
    return { url, username, password };
  },

  /** Optional PSTN trunk endpoint for the client leg (e.g. "PJSIP/exotel"). */
  asteriskTrunkEndpoint(): string | null {
    return (process.env.ASTERISK_TRUNK_ENDPOINT || '').trim() || null;
  },

  /** Dialplan context that answers and joins ConfBridge. */
  asteriskCallContext(): string {
    return (process.env.ASTERISK_CALL_CONTEXT || 'nasven-call').trim();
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

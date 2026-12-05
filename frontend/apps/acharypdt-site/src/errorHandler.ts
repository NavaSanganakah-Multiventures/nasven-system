import { Env } from './types';
import Database from 'better-sqlite3';

export type { Env };

// Assuming db is imported/available or handled.
const db = new Database('acharya.db');

export async function handleGlobalError(error: any, context: string, env: Env) {
  try {
    console.error(`[Global Error] ${context}:`, error);
    
    const errorMessage = error?.message || String(error);
    const stackTrace = error?.stack || 'No stack trace provided';
    
    // 1. Log to Database (D1 / SQLite Simulation)
    db.prepare('INSERT INTO system_errors (error_message, stack_trace, context) VALUES (?, ?, ?)').run(errorMessage, stackTrace, context);
    
    // 2. Alert Admin via Infobip WhatsApp
    try {
      const adminPhone = await env.SECRETS_KV.get('ADMIN_WHATSAPP_NUMBER') || process.env.ADMIN_WHATSAPP_NUMBER;
      const apiKey = await env.SECRETS_KV.get('INFOBIP_API_KEY') || process.env.INFOBIP_API_KEY;
      let baseUrl = await env.SECRETS_KV.get('INFOBIP_BASE_URL') || process.env.INFOBIP_BASE_URL;
      
      if (adminPhone && apiKey && baseUrl) {
        baseUrl = baseUrl.replace(/\/+$/, '');
        if (!baseUrl.startsWith('http')) baseUrl = `https://${baseUrl}`;
        
        const payload = {
          messages: [{
            from: await env.SECRETS_KV.get('ADMIN_WHATSAPP_SENDER') || process.env.ADMIN_WHATSAPP_SENDER,
            to: adminPhone,
            content: {
              templateName: 'auth',
              templateData: {
                body: { placeholders: ['CRITICAL_ERROR_CHECK_EMAIL'] },
                buttons: [{ type: 'URL', parameter: 'error' }]
              },
              language: 'en_GB'
            }
          }]
        };

        await fetch(`${baseUrl}/whatsapp/1/message/template`, {
          method: 'POST',
          headers: {
            'Authorization': `App ${apiKey}`,
            'Content-Type': 'application/json',
            'Accept': 'application/json',
          },
          body: JSON.stringify(payload)
        });
        console.log(`[Alert] WhatsApp error alert sent to ${adminPhone}`);
      }
    } catch (waErr) {
      console.error('Failed to send WhatsApp alert for global error', waErr);
    }

    // 3. Send Cloudflare Email Alert to Admin (using new Cloudflare Native Email Sending binding)
    const adminEmail = await env.SECRETS_KV.get('ADMIN_CONTACT_EMAIL') || process.env.ADMIN_CONTACT_EMAIL;
    
    if (!adminEmail) {
      console.warn('Admin Email credentials missing. Skipping email alert.');
      return;
    }

    try {
      // Use dynamic import to avoid Node/Express crashing on 'cloudflare:email' in local development.
      // In Cloudflare Workers environment, this successfully resolves to the email module.
      // @ts-ignore
      const { sendEmail } = await import('./lib/email.ts');
      
      await sendEmail(
        env,
        adminEmail,
        `[CRITICAL ALERT] System Exception: ${context}`,
        `A critical error occurred in the platform.\n\nContext: ${context}\nError: ${errorMessage}\n\nStack Trace:\n${stackTrace}\n\nPlease check the system immediately.`
      );
    } catch (bindErr: any) {
       console.log(`[Local Warning] Native Cloudflare EMAIL binding import skipped: ${bindErr.message}`);
    }
  } catch (handlerErr) {
    console.error('CRITICAL: handleGlobalError itself threw an exception!', handlerErr);
  }
}

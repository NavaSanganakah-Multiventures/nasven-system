import { Env } from '../errorHandler';

// Helper to get secrets
async function getSecret(env: any, key: string): Promise<string> {
  // Supports both Cloudflare KV (passed via env) and fallback to process.env
  return (env && env.SECRETS_KV && await env.SECRETS_KV.get(key)) || process.env[key] || '';
}

export async function sendWhatsAppOTP(env: any, phone: string, otp: string) {
  const apiKey = await getSecret(env, 'INFOBIP_API_KEY');
  let baseUrl = await getSecret(env, 'INFOBIP_BASE_URL');
  
  // URL cleanup
  baseUrl = baseUrl.replace(/\/+$/, '');
  if (!baseUrl.startsWith('http')) {
    baseUrl = `https://${baseUrl}`;
  }

  const payload = {
    messages: [
      {
        from: await getSecret(env, 'ADMIN_WHATSAPP_SENDER'),
        to: phone,
        content: {
          templateName: 'auth',
          templateData: {
            body: {
              placeholders: [otp] // Message body mein OTP
            },
            buttons: [
              {
                type: 'URL',
                parameter: otp // Button link mein OTP
              }
            ]
          },
          language: 'en_GB'
        }
      }
    ]
  };

  const response = await fetch(`${baseUrl}/whatsapp/1/message/template`, {
    method: 'POST',
    headers: {
      'Authorization': `App ${apiKey}`,
      'Content-Type': 'application/json',
      'Accept': 'application/json',
    },
    body: JSON.stringify(payload)
  });

  const responseData = await response.text();
  console.log('Infobip Response:', responseData);

  if (!response.ok) {
    throw new Error(`Infobip API Error: ${responseData}`);
  }
}

import { EmailMessage } from "cloudflare:email";
import { Env } from '../types';

// 2. ईमेल भेजने का मेन फंक्शन (Main Email Sending Function)
export async function sendEmail(env: Env, to: string, subject: string, text: string) {
  // अगर बाइंडिंग नहीं मिली तो प्रोसेस रोक दें
  if (!env.EMAIL) {
    console.log("EMAIL binding not found. Skipping email to:", to);
    return;
  }
  
  try {
    // यहाँ Cloudflare में verified ईमेल एड्रेस डालें
    const from = "Yagya Ashram <om@yagyaashram.com>";
    const replyTo = "om@yagyaashram.com";
    
    // MIME (Multipurpose Internet Mail Extensions) फॉर्मेट स्ट्रिंग तैयार करना
    const mime = [
      `From: ${from}`,
      `To: ${to}`,
      `Reply-To: ${replyTo}`,
      `Subject: ${subject}`,
      `Content-Type: text/plain; charset="utf-8"`,
      "",
      text
    ].join('\r\n');

    // EmailMessage ऑब्जेक्ट बनाना
    const message = new EmailMessage(
      "om@yagyaashram.com", // Sender Email (Verified Email)
      to,                   // Recipient Email
      mime                  // MIME Message text
    );

    // ईमेल भेजना
    await env.EMAIL.send(message);
    console.log(`Cloudflare Email sent successfully to ${to}`);
    
  } catch (error) {
    console.error(`Failed to send Cloudflare Email to ${to}:`, error);
    throw error;
  }
}

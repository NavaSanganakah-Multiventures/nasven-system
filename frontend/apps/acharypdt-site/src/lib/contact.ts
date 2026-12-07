import { SITE } from '../data/site';

export function whatsappUrl(message: string): string {
  return `https://wa.me/${SITE.whatsapp}?text=${encodeURIComponent(message)}`;
}

export function mailtoUrl(subject: string, body: string): string {
  return `mailto:${SITE.email}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
}

export function openWhatsApp(message: string): void {
  window.open(whatsappUrl(message), '_blank', 'noopener,noreferrer');
}

export function bookingMessage(data: {
  name: string;
  phone: string;
  email?: string;
  service?: string;
  date?: string;
  time?: string;
  birth?: string;
  message?: string;
  token?: string;
}): string {
  return [
    'नमस्ते आचार्य जी,',
    'मैं परामर्श हेतु अपॉइंटमेंट बुक करना चाहता/चाहती हूँ।',
    '',
    `नाम: ${data.name}`,
    `फोन: ${data.phone}`,
    data.email ? `ईमेल: ${data.email}` : '',
    data.service ? `सेवा: ${data.service}` : '',
    data.date ? `पसंदीदा तिथि: ${data.date}` : '',
    data.time ? `पसंदीदा समय: ${data.time}` : '',
    data.birth ? `जन्म विवरण: ${data.birth}` : '',
    data.message ? `प्रश्न/संदेश: ${data.message}` : '',
    data.token ? `बुकिंग टोकन: ${data.token}` : '',
    '',
    'कृपया उपलब्ध समय एवं शुल्क की जानकारी दें। धन्यवाद।',
  ]
    .filter(Boolean)
    .join('\n');
}

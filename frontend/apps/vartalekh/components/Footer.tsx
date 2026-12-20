"use client";

// Site footer + newsletter signup. The signup needs client interactivity
// (POSTs to /newsletter/signup and shows the real result inline), so this
// component fetches settings/navigation client-side instead of receiving
// them from a server parent. Initial render uses the same fallbacks the
// server version used when the API had no data.
import { useState, useEffect, type FormEvent } from 'react';
import Link from 'next/link';
import { vartalekhFetch, newsletterSignup } from '@/lib/api-client';

export default function Footer() {
  const [settings, setSettings] = useState<any>(null);
  const [navItems, setNavItems] = useState<any[]>([]);
  const [email, setEmail] = useState('');
  const [website, setWebsite] = useState(''); // honeypot: humans never fill this
  const [formStatus, setFormStatus] = useState<'idle' | 'submitting' | 'success' | 'error'>('idle');
  const [formMessage, setFormMessage] = useState('');

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const [settingsRes, navRes] = await Promise.all([
          vartalekhFetch('/settings'),
          vartalekhFetch('/navigation'),
        ]);
        if (cancelled) return;
        if (settingsRes.ok) {
          const data = await settingsRes.json().catch(() => null);
          if (!cancelled && data) setSettings(data);
        }
        if (navRes.ok) {
          const data: any = await navRes.json().catch(() => []);
          if (!cancelled) setNavItems(Array.isArray(data) ? data : []);
        }
      } catch {
        /* keep fallbacks */
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const footerItems = navItems.filter((i: any) => i.location === 'footer');

  let socialLinks: Record<string, string> = {};
  try {
    socialLinks = settings?.social_links
      ? typeof settings.social_links === 'string'
        ? JSON.parse(settings.social_links)
        : settings.social_links
      : {};
  } catch {
    socialLinks = {};
  }

  const handleNewsletterSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const value = email.trim();
    if (!value || formStatus === 'submitting') return;
    setFormStatus('submitting');
    setFormMessage('');
    try {
      const res = await newsletterSignup(value, 'footer', website);
      const data: any = await res.json().catch(() => null);
      if (!res.ok) {
        setFormStatus('error');
        setFormMessage('सदस्यता नहीं हो सकी। कृपया सही ईमेल डालकर फिर से प्रयास करें।');
        return;
      }
      setFormStatus('success');
      setFormMessage(
        typeof data?.message === 'string' && data.message
          ? data.message
          : 'धन्यवाद! आपकी सदस्यता दर्ज हो गई है।'
      );
      setEmail('');
      setWebsite('');
    } catch {
      setFormStatus('error');
      setFormMessage('सदस्यता नहीं हो सकी। कृपया अपना इंटरनेट कनेक्शन जाँचकर फिर से प्रयास करें।');
    }
  };

  return (
    <footer className="border-t border-surface-2 mt-20 py-16 bg-surface overflow-hidden relative">
      <div className="absolute top-0 right-0 w-64 h-64 bg-purple-50 rounded-full blur-3xl opacity-50 -translate-y-1/2 translate-x-1/2"></div>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative">
        <div className="flex flex-col md:flex-row justify-between items-center md:items-start gap-12">

          <div className="text-center md:text-left max-w-sm">
            <h2 className="text-3xl font-bold tracking-tight font-space mb-4 transition-colors">
              {settings?.site_title?.split('Varta')[0] || 'Varta'}<span className="text-purple-600">Lekh</span>
            </h2>
            <p className="text-sm font-medium text-muted leading-relaxed">
              {settings?.site_description || 'The modern publishing platform for curated articles on education, technology, current affairs, and modern lifestyle.'}
            </p>

            <div className="mt-8 text-left">
              <h3 className="font-bold text-foreground mb-3">न्यूज़लेटर से जुड़ें</h3>
              <form onSubmit={handleNewsletterSubmit} className="flex gap-2">
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => {
                    setEmail(e.target.value);
                    if (formStatus === 'error' || formStatus === 'success') {
                      setFormStatus('idle');
                      setFormMessage('');
                    }
                  }}
                  placeholder="आपका ईमेल"
                  aria-label="आपका ईमेल"
                  autoComplete="email"
                  className="flex-1 min-w-0 rounded-xl border border-line bg-surface px-4 py-3 text-sm font-medium text-foreground placeholder:text-muted focus:border-purple-600 focus:outline-none focus:ring-2 focus:ring-purple-100"
                />
                <button
                  type="submit"
                  disabled={formStatus === 'submitting' || !email.trim()}
                  className="shrink-0 px-5 py-3 bg-purple-600 text-accent-contrast rounded-xl text-sm font-bold hover:bg-foreground transition-all disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {formStatus === 'submitting' ? 'भेजा जा रहा है…' : 'जुड़ें'}
                </button>
              </form>
              {/* Honeypot: off-screen, never shown to humans — bots fill it. */}
              <div aria-hidden="true" className="absolute -left-[9999px] top-auto h-px w-px overflow-hidden">
                <label>
                  Website
                  <input
                    type="text"
                    name="website"
                    value={website}
                    onChange={(e) => setWebsite(e.target.value)}
                    autoComplete="off"
                    tabIndex={-1}
                  />
                </label>
              </div>
              {formMessage && (
                <p
                  role="status"
                  className={`text-sm font-medium mt-3 ${formStatus === 'success' ? 'text-purple-700' : 'text-red-600'}`}
                >
                  {formMessage}
                </p>
              )}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-12 md:gap-24 text-center md:text-left">
            <div>
              <h3 className="font-bold text-foreground border-b-2 border-purple-600 inline-block mb-6 pb-1">Resources</h3>
              <ul className="space-y-3 text-sm text-muted font-bold">
                {footerItems.map((item: any) => (
                  <li key={item.id}>
                    <Link href={item.url} className="hover:text-purple-600 transition-colors uppercase tracking-tight">{item.label}</Link>
                  </li>
                ))}
              </ul>
            </div>

            <div>
              <h3 className="font-bold text-foreground border-b-2 border-blue-600 inline-block mb-6 pb-1">Support</h3>
              <ul className="space-y-3 text-sm text-muted font-bold">
                <li><Link href="/contact" className="hover:text-blue-600 transition-colors uppercase tracking-tight">Contact Us</Link></li>
                <li><a href={`mailto:${settings?.contact_email || 'admin@vartalekh.in'}`} className="hover:text-blue-600 transition-colors uppercase tracking-tight">Direct Mail</a></li>
              </ul>
            </div>
          </div>

        </div>

        <div className="border-t border-surface-2 mt-16 pt-8 flex flex-col md:flex-row justify-between items-center gap-6">
          <p className="text-sm font-bold text-muted">
            © {new Date().getFullYear()} {settings?.site_title || 'VartaLekh'}. Node: Global Edge.
          </p>
          <div className="flex gap-6 text-sm font-bold text-muted">
            {socialLinks.twitter && <Link href={socialLinks.twitter} className="hover:text-purple-600 transition-colors uppercase tracking-widest">Twitter</Link>}
            {socialLinks.facebook && <Link href={socialLinks.facebook} className="hover:text-purple-600 transition-colors uppercase tracking-widest">Facebook</Link>}
            {socialLinks.instagram && <Link href={socialLinks.instagram} className="hover:text-pink-600 transition-colors uppercase tracking-widest">Instagram</Link>}
          </div>
        </div>
      </div>
    </footer>
  );
}

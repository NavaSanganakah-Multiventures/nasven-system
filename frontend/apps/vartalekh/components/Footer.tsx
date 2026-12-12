"use client";
import { vartalekhFetch } from '@/lib/api-client';

import { useState, useEffect } from 'react';
import Link from 'next/link';

export default function Footer() {
  const [settings, setSettings] = useState<any>(null);
  const [navItems, setNavItems] = useState<any[]>([]);

  useEffect(() => {
    vartalekhFetch('/settings').then(res => res.json()).then(setSettings).catch(() => {});
    vartalekhFetch('/navigation').then(res => res.json()).then(data => {
      setNavItems(Array.isArray(data) ? data.filter((i: any) => i.location === 'footer') : []);
    }).catch(() => {});
  }, []);

  let socialLinks: Record<string, string> = {};
  try {
    socialLinks = settings?.social_links ? (typeof settings.social_links === 'string' ? JSON.parse(settings.social_links) : settings.social_links) : {};
  } catch (e) {}

  return (
    <footer className="border-t border-gray-100 mt-20 py-16 bg-white overflow-hidden relative">
      <div className="absolute top-0 right-0 w-64 h-64 bg-purple-50 rounded-full blur-3xl opacity-50 -translate-y-1/2 translate-x-1/2"></div>
      
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative">
        <div className="flex flex-col md:flex-row justify-between items-center md:items-start gap-12">

          <div className="text-center md:text-left max-w-sm">
            <h2 className="text-3xl font-bold tracking-tight font-space mb-4 transition-colors">
              {settings?.site_title?.split('Varta')[0] || 'Varta'}<span className="text-purple-600">Lekh</span>
            </h2>
            <p className="text-sm font-medium text-gray-500 leading-relaxed">
              {settings?.site_description || 'The modern publishing platform for curated articles on education, technology, current affairs, and modern lifestyle.'}
            </p>
          </div>

          <div className="grid grid-cols-2 gap-12 md:gap-24 text-center md:text-left">
            <div>
              <h3 className="font-bold text-gray-900 border-b-2 border-purple-600 inline-block mb-6 pb-1">Resources</h3>
              <ul className="space-y-3 text-sm text-gray-500 font-bold">
                {navItems.map(item => (
                  <li key={item.id}>
                    <Link href={item.url} className="hover:text-purple-600 transition-colors uppercase tracking-tight">{item.label}</Link>
                  </li>
                ))}
              </ul>
            </div>

            <div>
              <h3 className="font-bold text-gray-900 border-b-2 border-blue-600 inline-block mb-6 pb-1">Support</h3>
              <ul className="space-y-3 text-sm text-gray-500 font-bold">
                <li><Link href="/contact" className="hover:text-blue-600 transition-colors uppercase tracking-tight">Contact Us</Link></li>
                <li><a href={`mailto:${settings?.contact_email || 'admin@vartalekh.in'}`} className="hover:text-blue-600 transition-colors uppercase tracking-tight">Direct Mail</a></li>
              </ul>
            </div>
          </div>

        </div>

        <div className="border-t border-gray-100 mt-16 pt-8 flex flex-col md:flex-row justify-between items-center gap-6">
          <p className="text-sm font-bold text-gray-400">
            © {new Date().getFullYear()} {settings?.site_title || 'VartaLekh'}. Node: Global Edge.
          </p>
          <div className="flex gap-6 text-sm font-bold text-gray-400">
            {socialLinks.twitter && <Link href={socialLinks.twitter} className="hover:text-purple-600 transition-colors uppercase tracking-widest">Twitter</Link>}
            {socialLinks.facebook && <Link href={socialLinks.facebook} className="hover:text-blue-600 transition-colors uppercase tracking-widest">Facebook</Link>}
            {socialLinks.instagram && <Link href={socialLinks.instagram} className="hover:text-pink-600 transition-colors uppercase tracking-widest">Instagram</Link>}
          </div>
        </div>
      </div>
    </footer>
  );
}

import React from 'react';
import { Link } from 'react-router-dom';
import { Mail, MapPin, Phone, ArrowUpRight } from 'lucide-react';
import { DISCLAIMER, NAV_LINKS, SERVICES, SITE } from '../data/site';
import { Emblem } from './Emblem';

export default function Footer() {
  return (
    <footer className="relative overflow-hidden bg-ink text-ivory">
      <div className="pointer-events-none absolute inset-0 pattern-dots opacity-[0.08]" />
      <div className="container-page relative py-16 sm:py-20">
        <div className="grid gap-12 lg:grid-cols-12">
          <div className="lg:col-span-5">
            <div className="flex items-center gap-3 text-gold-light">
              <Emblem className="h-11 w-11" />
              <div>
                <p className="font-deva text-lg text-ivory">{SITE.name}</p>
                <p className="text-[10px] font-semibold uppercase tracking-[0.24em] text-ivory/50">
                  {SITE.roleEn}
                </p>
              </div>
            </div>
            <p className="mt-6 max-w-md text-sm leading-relaxed text-ivory/65">
              प्राचीन वैदिक ज्ञान और आधुनिक गणितीय सटीकता के बीच एक सेतु। यज्ञ आश्रम, ब्यावरा से
              ज्योतिष, खगोलीय गणना और आध्यात्मिक मार्गदर्शन की सेवा।
            </p>
            <div className="mt-7 flex flex-wrap gap-2">
              {SITE.socials.map((social) => (
                <a
                  key={social.label}
                  href={social.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="rounded-full border border-ivory/15 px-3.5 py-1.5 text-[11px] font-medium text-ivory/70 transition-colors hover:border-gold-light/50 hover:text-ivory"
                >
                  {social.label}
                </a>
              ))}
            </div>
          </div>

          <div className="lg:col-span-2">
            <h3 className="text-[11px] font-semibold uppercase tracking-[0.24em] text-ivory/40">पृष्ठ</h3>
            <ul className="mt-5 space-y-3 text-sm">
              {NAV_LINKS.map((link) => (
                <li key={link.to}>
                  <Link to={link.to} className="text-ivory/70 transition-colors hover:text-gold-light">
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          <div className="lg:col-span-2">
            <h3 className="text-[11px] font-semibold uppercase tracking-[0.24em] text-ivory/40">सेवाएँ</h3>
            <ul className="mt-5 space-y-3 text-sm">
              {SERVICES.slice(0, 6).map((service) => (
                <li key={service.slug}>
                  <Link to="/services" className="text-ivory/70 transition-colors hover:text-gold-light">
                    {service.title}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          <div className="lg:col-span-3">
            <h3 className="text-[11px] font-semibold uppercase tracking-[0.24em] text-ivory/40">संपर्क</h3>
            <ul className="mt-5 space-y-4 text-sm text-ivory/70">
              <li>
                <a href={`tel:${SITE.phoneRaw}`} className="flex items-start gap-3 transition-colors hover:text-gold-light">
                  <Phone size={15} className="mt-0.5 shrink-0 text-gold-light" />
                  {SITE.phone}
                </a>
              </li>
              <li>
                <a href={`mailto:${SITE.email}`} className="flex items-start gap-3 transition-colors hover:text-gold-light">
                  <Mail size={15} className="mt-0.5 shrink-0 text-gold-light" />
                  {SITE.email}
                </a>
              </li>
              <li className="flex items-start gap-3">
                <MapPin size={15} className="mt-0.5 shrink-0 text-gold-light" />
                <span>
                  {SITE.address.line1}
                  <br />
                  {SITE.address.line2}
                </span>
              </li>
            </ul>
            <Link
              to="/booking"
              className="mt-6 inline-flex items-center gap-2 rounded-full bg-gold-light px-5 py-2.5 text-xs font-bold text-ink transition-colors hover:bg-ivory"
            >
              अपॉइंटमेंट लें
              <ArrowUpRight size={14} />
            </Link>
          </div>
        </div>

        <div className="mt-14 border-t border-ivory/10 pt-8">
          <div className="grid gap-6 text-xs leading-relaxed text-ivory/45 lg:grid-cols-2">
            <div>
              <p className="font-semibold text-ivory/70">{SITE.company.legalName}</p>
              <p className="mt-1">
                सीआईएन: {SITE.company.cin} · स्थापना: {SITE.company.incorporated} · डीपीआईआईटी: {SITE.company.dpiit}
              </p>
              <p className="mt-1">{SITE.company.address}</p>
            </div>
            <p className="lg:text-right">{DISCLAIMER}</p>
          </div>
          <div className="mt-8 flex flex-col items-start justify-between gap-3 border-t border-ivory/10 pt-6 text-[11px] text-ivory/40 sm:flex-row sm:items-center">
            <p>© {new Date().getFullYear()} {SITE.name} · सर्वाधिकार सुरक्षित।</p>
            <p>श्रद्धा से गणना, गणना से मार्गदर्शन।</p>
          </div>
        </div>
      </div>
    </footer>
  );
}

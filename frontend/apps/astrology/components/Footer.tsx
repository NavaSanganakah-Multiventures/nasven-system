'use client';

/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * NASVEN Jyotish Frontend — Responsive Vedic 4-Column Footer
 * Rule 06 / Rule 12 / Rule 20 compliant: Sub-250 lines.
 */

import Link from 'next/link';
import { GLOBAL_FOOTER_DISCLAIMER } from '@/lib/disclaimers';

const LEGAL_BASE = 'https://www.navasanganakah.com/en/legal';

const LEGAL_LINKS = [
  { href: `${LEGAL_BASE}/terms`, label: 'सेवा शर्तें (Terms)' },
  { href: `${LEGAL_BASE}/privacy`, label: 'गोपनीयता नीति (Privacy)' },
  { href: `${LEGAL_BASE}/refund`, label: 'रिफ़ंड नीति (Refund)' },
  { href: `${LEGAL_BASE}/shipping`, label: 'डिलीवरी नीति (Shipping)' },
  { href: `${LEGAL_BASE}/contact`, label: 'संपर्क करें (Contact)' },
];

export default function Footer() {
  return (
    <footer className="mt-16 sm:mt-24 border-t border-slate-800/80 bg-[#05070f] text-xs text-slate-400">
      <div className="mx-auto max-w-7xl px-4 py-10 sm:py-12">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-8">
          {/* Col 1: Brand & Corporate */}
          <div className="space-y-3">
            <div className="flex items-center gap-2">
              <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-amber-500/10 text-amber-400 border border-amber-500/30">
                🕉️
              </span>
              <span className="text-base font-bold text-amber-400">
                NASVEN <span className="text-slate-100">Astrology</span>
              </span>
            </div>
            <p className="text-[11px] text-slate-400 leading-relaxed">
              शास्त्रीय वैदिक ज्योतिष, सूर्य-सिद्धांत एवं दृक्-गणित खगोलीय गणना का संप्रभु स्वदेशी मंच।
            </p>
            <div className="pt-1 text-[11px] text-slate-500 space-y-1">
              <p className="font-semibold text-slate-400">
                NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED
              </p>
              <p>CIN: U62011MP2026OPC087708</p>
              <p>निदेशक: आचार्य पंडित धीरेंद्र त्रिपाठी</p>
              <p>राजगढ़-465677, मध्य प्रदेश, भारत</p>
              <p className="text-amber-400/80">info@navasanganakah.com</p>
            </div>
          </div>

          {/* Col 2: Kundli & Charts */}
          <div className="space-y-3">
            <h4 className="font-bold text-slate-200 text-sm">कुण्डली व वर्ग चक्र</h4>
            <ul className="space-y-2 text-[11px]">
              <li>
                <Link href="/tools/report" className="hover:text-amber-300 transition">
                  सम्पूर्ण जन्मपत्रिका PDF
                </Link>
              </li>
              <li>
                <Link href="/tools/astro" className="hover:text-amber-300 transition">
                  लग्न चक्र, ग्रह स्पष्ट व षड्बल
                </Link>
              </li>
              <li>
                <Link href="/tools/varga" className="hover:text-amber-300 transition">
                  षोडशवर्ग (D1 से D60)
                </Link>
              </li>
              <li>
                <Link href="/tools/ashtakavarga" className="hover:text-amber-300 transition">
                  अष्टकवर्ग (SAV / BAV)
                </Link>
              </li>
              <li>
                <Link href="/tools/lalkitab" className="hover:text-amber-300 transition">
                  लाल किताब चक्र व उपाय
                </Link>
              </li>
              <li>
                <Link href="/tools/reverse" className="hover:text-amber-300 transition">
                  विपरीत गणना (नष्ट जातक)
                </Link>
              </li>
            </ul>
          </div>

          {/* Col 3: Dasha, Muhurat & Consult */}
          <div className="space-y-3">
            <h4 className="font-bold text-slate-200 text-sm">दशा, मुहूर्त व परामर्श</h4>
            <ul className="space-y-2 text-[11px]">
              <li>
                <Link href="/tools/yogas" className="hover:text-amber-300 transition">
                  वैदिक योग व दोष (मांगलिक/कालसर्प)
                </Link>
              </li>
              <li>
                <Link href="/tools/sadesati" className="hover:text-amber-300 transition">
                  शनि साढ़े साती व ढैया
                </Link>
              </li>
              <li>
                <Link href="/tools/dasha" className="hover:text-amber-300 transition">
                  विम्शोत्तरी व योगिनी दशा
                </Link>
              </li>
              <li>
                <Link href="/tools/panchang" className="hover:text-amber-300 transition">
                  दैनिक पंचांग व सूर्योदय
                </Link>
              </li>
              <li>
                <Link href="/tools/choghadiya" className="hover:text-amber-300 transition">
                  दिन-रात चौघड़िया व 24 होरा
                </Link>
              </li>
              <li>
                <Link href="/consult" className="text-amber-400 font-semibold hover:text-amber-300 transition">
                  आचार्य परामर्श अपॉइंटमेंट →
                </Link>
              </li>
            </ul>
          </div>

          {/* Col 4: Legal & Policies */}
          <div className="space-y-3">
            <h4 className="font-bold text-slate-200 text-sm">नीतियां व संप्रभुता</h4>
            <ul className="space-y-2 text-[11px]">
              {LEGAL_LINKS.map((l) => (
                <li key={l.href}>
                  <a href={l.href} target="_blank" rel="noreferrer" className="hover:text-amber-300 transition">
                    {l.label}
                  </a>
                </li>
              ))}
              <li>
                <Link href="/pricing" className="hover:text-amber-300 transition">
                  योजनाएँ व सदस्यता शुल्क
                </Link>
              </li>
              <li>
                <Link href="/dashboard" className="hover:text-amber-300 transition">
                  ज्योतिषी API डैशबोर्ड
                </Link>
              </li>
            </ul>
          </div>
        </div>

        {/* Mandatory global compliance disclaimer (Handbook §5.1 / Rule 20 §3) */}
        <p
          id="global-disclaimer"
          className="mt-8 border-t border-slate-800/60 pt-6 text-[11px] leading-relaxed text-slate-500 text-justify"
        >
          {GLOBAL_FOOTER_DISCLAIMER}
        </p>

        {/* Bottom Bar */}
        <div className="mt-6 pt-5 border-t border-slate-800/80 flex flex-col sm:flex-row items-center justify-between gap-3 text-[11px] text-slate-500 text-center sm:text-left">
          <p>© {new Date().getFullYear()} NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED. सर्वाधिकार सुरक्षित।</p>
          <p className="text-amber-400/80 font-serif">ॐ असतो मा सद्गमय । तमसो मा ज्योतिर्गमय । मृत्योर्मा अमृतं गमय ॥</p>
        </div>
      </div>
    </footer>
  );
}

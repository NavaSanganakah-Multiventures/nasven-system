import Link from 'next/link';

const LEGAL_BASE = 'https://www.navasanganakah.com/en/legal';

const LEGAL_LINKS = [
  { href: `${LEGAL_BASE}/terms`, label: 'सेवा शर्तें (Terms)' },
  { href: `${LEGAL_BASE}/privacy`, label: 'गोपनीयता नीति (Privacy)' },
  { href: `${LEGAL_BASE}/refund`, label: 'रिफ़ंड नीति (Refund)' },
  { href: `${LEGAL_BASE}/shipping`, label: 'डिलीवरी नीति' },
  { href: `${LEGAL_BASE}/contact`, label: 'संपर्क करें' },
];

export default function Footer() {
  return (
    <footer className="mt-16 border-t border-slate-800/80 bg-[#060913] text-xs text-slate-400">
      <div className="mx-auto flex max-w-7xl flex-col gap-6 px-4 py-8 md:flex-row md:items-center md:justify-between">
        <div>
          <p className="font-semibold text-amber-300">
            NASVEN Astrology NASA — वैदिक ज्योतिष एवं खगोलीय गणना मंच
          </p>
          <p className="mt-1 text-[11px] text-slate-500">
            NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED • खगोलीय गणना व शास्त्रीय शोध आधारित
          </p>
        </div>

        <div className="flex flex-wrap gap-4">
          <Link href="/tools" className="hover:text-amber-300">सभी उपकरण</Link>
          <Link href="/consult" className="hover:text-amber-300">आचार्य परामर्श</Link>
          <Link href="/pricing" className="hover:text-amber-300">योजनाएँ व शुल्क</Link>
          <Link href="/dashboard" className="hover:text-amber-300">डैशबोर्ड</Link>
        </div>

        <div className="flex flex-wrap gap-4 text-[11px] text-slate-500">
          {LEGAL_LINKS.map((l) => (
            <a key={l.href} href={l.href} target="_blank" rel="noreferrer" className="hover:text-slate-300">
              {l.label}
            </a>
          ))}
        </div>
      </div>
    </footer>
  );
}

import Link from 'next/link';
import { GLOBAL_FOOTER_DISCLAIMER } from '@/lib/disclaimers';

const LEGAL_BASE = 'https://www.navasanganakah.com/en/legal';

const LEGAL_LINKS = [
  { href: `${LEGAL_BASE}/terms`, label: 'सेवा शर्तें' },
  { href: `${LEGAL_BASE}/privacy`, label: 'गोपनीयता नीति' },
  { href: `${LEGAL_BASE}/refund`, label: 'रिफ़ंड नीति' },
  { href: `${LEGAL_BASE}/shipping`, label: 'डिलीवरी नीति' },
  { href: `${LEGAL_BASE}/contact`, label: 'संपर्क करें' },
];

const TOOL_LINKS = [
  { href: '/tools/astro', label: 'कुंडली व ग्रह स्पष्ट' },
  { href: '/tools/varga', label: 'षोडशवर्ग (D1–D60)' },
  { href: '/tools/ashtakavarga', label: 'अष्टकवर्ग (SAV/BAV)' },
  { href: '/tools/report', label: 'जन्मपत्रिका PDF' },
  { href: '/tools/dasha', label: 'विम्शोत्तरी दशा' },
  { href: '/tools/yogas', label: 'योग व दोष' },
  { href: '/tools/sadesati', label: 'साढ़े साती' },
];

const DAILY_LINKS = [
  { href: '/tools/panchang', label: 'दैनिक पंचांग' },
  { href: '/tools/choghadiya', label: 'चौघड़िया व होरा' },
  { href: '/tools/muhurat', label: 'विवाह मुहूर्त' },
  { href: '/tools/transit', label: 'गोचर व संक्रांति' },
  { href: '/tools/matchmaking', label: 'कुंडली मिलान' },
  { href: '/astrologers', label: 'ज्योतिषी खोजें' },
  { href: '/free-kundli', label: 'फ्री कुंडली' },
  { href: '/consult', label: 'आचार्य परामर्श' },
  { href: '/pricing', label: 'योजनाएँ व शुल्क' },
];

export default function Footer() {
  return (
    <footer className="mt-16 border-t border-line bg-surface/40 text-xs text-muted sm:mt-24">
      <div className="mx-auto w-full max-w-7xl px-4 py-10 sm:px-6 sm:py-12">
        <div className="grid grid-cols-1 gap-8 sm:grid-cols-2 lg:grid-cols-4">
          <div className="space-y-3">
            <Link href="/" className="flex items-center gap-2">
              <span className="flex h-8 w-8 items-center justify-center rounded-xl border border-accent/30 bg-accent/10 text-accent">
                <span aria-hidden="true">🕉️</span>
              </span>
              <span className="text-base font-bold text-foreground">
                NASVEN <span className="text-accent">Jyotish</span>
              </span>
            </Link>
            <p className="text-[11px] leading-relaxed text-muted">
              शास्त्रीय वैदिक ज्योतिष, सूर्य-सिद्धांत एवं दृक्-गणित खगोलीय गणना का संप्रभु स्वदेशी मंच।
            </p>
            <div className="space-y-1 pt-1 text-[11px] text-muted">
              <p className="font-semibold text-slate-300">
                NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED
              </p>
              <p>CIN: U62011MP2026OPC087708</p>
              <p>निदेशक: आचार्य पंडित धीरेंद्र त्रिपाठी</p>
              <p>राजगढ़-465677, मध्य प्रदेश, भारत</p>
              <p className="text-accent">info@navasanganakah.com</p>
            </div>
          </div>

          <FooterColumn title="कुंडली व वर्ग" links={TOOL_LINKS} />
          <FooterColumn title="पंचांग, मुहूर्त व परामर्श" links={DAILY_LINKS} />

          <div className="space-y-3">
            <h3 className="text-sm font-bold text-foreground">नीतियाँ व संप्रभुता</h3>
            <ul className="space-y-2 text-[11px]">
              {LEGAL_LINKS.map((link) => (
                <li key={link.href}>
                  <a
                    href={link.href}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex min-h-6 items-center transition hover:text-accent"
                  >
                    {link.label}
                  </a>
                </li>
              ))}
              <li>
                <Link href="/dashboard" className="inline-flex min-h-6 items-center transition hover:text-accent">
                  ज्योतिषी API डैशबोर्ड
                </Link>
              </li>
              <li>
                <Link href="/tools" className="inline-flex min-h-6 items-center transition hover:text-accent">
                  सम्पूर्ण उपकरण संग्रह
                </Link>
              </li>
            </ul>
          </div>
        </div>

        <p
          id="global-disclaimer"
          className="mt-8 border-t border-line pt-6 text-justify text-[11px] leading-relaxed text-muted"
        >
          {GLOBAL_FOOTER_DISCLAIMER}
        </p>

        <div className="mt-6 flex flex-col items-center justify-between gap-3 border-t border-line pt-5 text-center text-[11px] text-muted sm:flex-row sm:text-left">
          <p>
            © {new Date().getFullYear()} NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED. सर्वाधिकार
            सुरक्षित।
          </p>
          <p className="font-serif text-accent">
            ॐ असतो मा सद्गमय । तमसो मा ज्योतिर्गमय । मृत्योर्मा अमृतं गमय ॥
          </p>
        </div>
      </div>
    </footer>
  );
}

function FooterColumn({
  title,
  links,
}: {
  title: string;
  links: ReadonlyArray<{ href: string; label: string }>;
}) {
  return (
    <div className="space-y-3">
      <h3 className="text-sm font-bold text-foreground">{title}</h3>
      <ul className="space-y-2 text-[11px]">
        {links.map((link) => (
          <li key={link.href}>
            <Link href={link.href} className="inline-flex min-h-6 items-center transition hover:text-accent">
              {link.label}
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
